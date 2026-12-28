"""Register, log in, and "who am I"."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import Session, select

from app.guardrails import check_can_sign_up, check_can_try_password, note_wrong_password
from app.guests import delete_users, new_guest
from app.models import Recover, Recovered, Token, User, UserCreate, UserCreated, UserRead
from app.plans import effective_plan
from app.security import (
    CurrentUser,
    SessionDep,
    check_recovery_code,
    create_token,
    hash_password,
    hash_recovery_code,
    new_recovery_code,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

UNKNOWN_USER = hash_password("nobody has this password")


def read_user(user: User) -> UserRead:
    # The plan that applies here, which in the personal edition is always Pro.
    return UserRead.model_validate(
        user, update={"plan": effective_plan(user), "has_recovery_code": bool(user.recovery_hash)}
    )


def check_username_is_free(session: Session, username: str) -> None:
    if session.exec(select(User).where(User.username == username)).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is taken")


@router.post("/register", response_model=UserCreated, status_code=status.HTTP_201_CREATED)
def register(body: UserCreate, request: Request, session: SessionDep) -> UserCreated:
    check_can_sign_up(request, session, body.code)
    check_username_is_free(session, body.username)
    code = new_recovery_code()
    user = User(
        username=body.username,
        password_hash=hash_password(body.password),
        recovery_hash=hash_recovery_code(code),
    )
    session.add(user)
    session.commit()
    session.refresh(user)  # load the id the database just assigned
    return UserCreated(**read_user(user).model_dump(), recovery_code=code)


@router.post("/guest", response_model=Token, status_code=status.HTTP_201_CREATED)
def skip_login(request: Request, session: SessionDep) -> Token:
    """Skip login: a temporary account, deleted after about a day."""
    user = new_guest(session, request)
    assert user.id is not None  # noqa: S101
    return Token(access_token=create_token(user.id, user.token_version))


def _only_guests(user: User) -> None:
    if not user.guest:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already have an account")


@router.post("/keep", response_model=UserCreated, status_code=status.HTTP_201_CREATED)
def keep(body: UserCreate, request: Request, user: CurrentUser, session: SessionDep) -> UserCreated:
    """Turn a guest into an account, with the decks and reviews they already have."""
    _only_guests(user)
    check_can_sign_up(request, session, body.code)
    check_username_is_free(session, body.username)
    code = new_recovery_code()
    user.username = body.username
    user.password_hash = hash_password(body.password)
    user.recovery_hash = hash_recovery_code(code)
    user.guest = False
    session.add(user)
    session.commit()
    session.refresh(user)
    return UserCreated(**read_user(user).model_dump(), recovery_code=code)


@router.delete("/guest", status_code=status.HTTP_204_NO_CONTENT)
def leave(user: CurrentUser, session: SessionDep) -> Response:
    """A guest is going: delete what they did now, not tomorrow."""
    _only_guests(user)
    assert user.id is not None  # noqa: S101
    delete_users(session, [user.id])
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/login", response_model=Token)
def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], request: Request, session: SessionDep
) -> Token:
    # A form, not JSON: that is OAuth2's shape, and what lets the Authorize button on
    # /api/docs log in.
    username = form.username.strip().lower()
    check_can_try_password(request, username)
    user = session.exec(select(User).where(User.username == username)).first()
    # Same answer whether the username or the password is wrong, so nobody can use this
    # endpoint to find out who has an account.
    # An unknown username is checked against a made-up hash, so it takes just as long too.
    known = verify_password(user.password_hash if user else UNKNOWN_USER, form.password)
    if user is None or not known:
        note_wrong_password(request, username)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong username or password")
    assert user.id is not None  # noqa: S101  # saved users always have an id
    return Token(access_token=create_token(user.id, user.token_version))


@router.post("/recover", response_model=Recovered)
def recover(body: Recover, request: Request, session: SessionDep) -> Recovered:
    """Forgot your password: the recovery code sets a new one. Each code works once."""
    username = body.username.strip().lower()
    check_can_try_password(request, username)  # the same limits as guessing a password
    user = session.exec(select(User).where(User.username == username)).first()
    if user is None or not check_recovery_code(user.recovery_hash, body.recovery_code):
        note_wrong_password(request, username)
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Wrong username or recovery code")
    code = new_recovery_code()
    user.password_hash = hash_password(body.new_password)
    user.recovery_hash = hash_recovery_code(code)
    user.token_version += 1  # every device is logged out
    session.add(user)
    session.commit()
    assert user.id is not None  # noqa: S101
    return Recovered(access_token=create_token(user.id, user.token_version), recovery_code=code)


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser) -> UserRead:
    return read_user(user)
