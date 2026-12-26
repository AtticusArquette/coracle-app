"""Your account: study settings, password, connector keys, your data, and deleting it all."""

import hashlib
import secrets
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlmodel import Session, col, delete, select

from app.guardrails import check_can_try_password, note_wrong_password
from app.models import (
    ApiKey,
    ApiKeyCreate,
    ApiKeyCreated,
    ApiKeyRead,
    Card,
    Deck,
    ExamAttempt,
    PasswordChange,
    PasswordConfirm,
    RecoveryCode,
    ReviewLog,
    Token,
    User,
    UsernameChange,
    UserRead,
    UserSettings,
    utcnow,
)
from app.plans import require_pro
from app.routers.auth import check_username_is_free, read_user
from app.security import (
    CurrentUser,
    SessionDep,
    create_token,
    hash_password,
    hash_recovery_code,
    new_recovery_code,
    verify_password,
)

router = APIRouter(prefix="/api/account", tags=["account"])


def _check_password(request: Request, user: User, password: str) -> None:
    check_can_try_password(request, user.username)
    # 403, not 401: a 401 would make the web app think you had been logged out.
    if not verify_password(user.password_hash, password):
        note_wrong_password(request, user.username)
        raise HTTPException(status.HTTP_403_FORBIDDEN, "That isn't your current password")


@router.patch("/settings", response_model=UserRead)
def update_settings(body: UserSettings, user: CurrentUser, session: SessionDep) -> UserRead:
    changes = body.model_dump(exclude_unset=True)
    if changes.get("scheduler") == "fsrs":
        require_pro(user, "The FSRS scheduler")
    user.sqlmodel_update(changes)
    session.add(user)
    session.commit()
    session.refresh(user)
    return read_user(user)


@router.post("/password", response_model=Token)
def change_password(
    body: PasswordChange, request: Request, user: CurrentUser, session: SessionDep
) -> Token:
    _check_password(request, user, body.current_password)
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1  # every other device is logged out
    session.add(user)
    session.commit()
    assert user.id is not None  # noqa: S101
    return Token(access_token=create_token(user.id, user.token_version))


@router.post("/username", response_model=UserRead)
def change_username(
    body: UsernameChange, request: Request, user: CurrentUser, session: SessionDep
) -> UserRead:
    _check_password(request, user, body.password)
    if body.username != user.username:
        check_username_is_free(session, body.username)
        user.username = body.username
        session.add(user)
        session.commit()
        session.refresh(user)
    return read_user(user)


@router.post("/recovery", response_model=RecoveryCode)
def replace_recovery_code(
    body: PasswordConfirm, request: Request, user: CurrentUser, session: SessionDep
) -> RecoveryCode:
    """A new recovery code. The old one, if there was one, stops working."""
    _check_password(request, user, body.password)
    code = new_recovery_code()
    user.recovery_hash = hash_recovery_code(code)
    session.add(user)
    session.commit()
    return RecoveryCode(recovery_code=code)


@router.get("/export")
def export_everything(user: CurrentUser, session: SessionDep) -> dict[str, Any]:
    """Everything stored about you, as JSON. On every plan: it's your data."""
    decks = session.exec(select(Deck).where(col(Deck.owner_id) == user.id)).all()
    exams = session.exec(select(ExamAttempt).where(col(ExamAttempt.user_id) == user.id)).all()
    logs = session.exec(select(ReviewLog).where(col(ReviewLog.user_id) == user.id)).all()
    return {
        "exported_at": utcnow().isoformat(),
        "account": read_user(user).model_dump(mode="json"),
        "decks": [
            deck.model_dump(mode="json")
            | {
                "cards": [
                    c.model_dump(mode="json", exclude={"source_key", "source_hash"})
                    for c in session.exec(select(Card).where(col(Card.deck_id) == deck.id)).all()
                ]
            }
            for deck in decks
        ],
        "exams": [e.model_dump(mode="json", exclude={"user_id"}) for e in exams],
        "reviews": [log.model_dump(mode="json", exclude={"before", "user_id"}) for log in logs],
    }


@router.post("/delete", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    body: PasswordConfirm, request: Request, user: CurrentUser, session: SessionDep
) -> Response:
    _check_password(request, user, body.password)
    mine = select(Deck.id).where(col(Deck.owner_id) == user.id)
    # Children first: a row can't be deleted while another still points at it.
    session.exec(delete(ReviewLog).where(col(ReviewLog.user_id) == user.id))
    session.exec(delete(ExamAttempt).where(col(ExamAttempt.user_id) == user.id))
    session.exec(delete(ApiKey).where(col(ApiKey.user_id) == user.id))
    session.exec(delete(Card).where(col(Card.deck_id).in_(mine)))
    session.exec(delete(Deck).where(col(Deck.owner_id) == user.id))
    session.delete(user)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- keys for the Claude connector ----------


def hash_key(key: str) -> str:
    # Plain SHA-256 is right here, unlike for passwords: a key is 256 random bits, so there is
    # no list of likely guesses for a fast hash to help with, and it's checked on every call.
    return hashlib.sha256(key.encode()).hexdigest()


def user_for_key(session: Session, key: str) -> User | None:
    row = session.exec(select(ApiKey).where(ApiKey.key_hash == hash_key(key))).first()
    if row is None:
        return None
    row.last_used_at = utcnow()
    session.add(row)
    session.commit()
    return session.get(User, row.user_id)


@router.get("/keys", response_model=list[ApiKeyRead])
def list_keys(user: CurrentUser, session: SessionDep) -> list[ApiKey]:
    return list(
        session.exec(
            select(ApiKey).where(col(ApiKey.user_id) == user.id).order_by(col(ApiKey.id))
        ).all()
    )


@router.post("/keys", response_model=ApiKeyCreated, status_code=status.HTTP_201_CREATED)
def create_key(body: ApiKeyCreate, user: CurrentUser, session: SessionDep) -> ApiKeyCreated:
    require_pro(user, "The Claude connector")
    assert user.id is not None  # noqa: S101
    key = "coracle_" + secrets.token_urlsafe(32)
    row = ApiKey(user_id=user.id, name=body.name, prefix=key[:14], key_hash=hash_key(key))
    session.add(row)
    session.commit()
    session.refresh(row)
    return ApiKeyCreated.model_validate(row, update={"key": key})


@router.delete("/keys/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_key(key_id: int, user: CurrentUser, session: SessionDep) -> Response:
    row = session.get(ApiKey, key_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Key not found")
    session.delete(row)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
