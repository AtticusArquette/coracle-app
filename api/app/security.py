"""Passwords (Argon2) and login tokens (JWT), plus the "who is calling?" dependency."""

import hashlib
import hmac
import secrets
from datetime import timedelta
from typing import Annotated

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session

from app.config import get_settings
from app.db import get_session
from app.models import User, utcnow

_hasher = PasswordHasher()  # Argon2id with the library's recommended cost settings
_ALGORITHM = "HS256"

# Tells FastAPI (and the /api/docs page) that protected routes expect
# "Authorization: Bearer <token>", and where to get one.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerificationError:
        return False


# No 0, 1, I, L, O or U, which are easy to misread on paper.
_CODE_LETTERS = "ABCDEFGHJKMNPQRSTVWXYZ23456789"


def new_recovery_code() -> str:
    """Such as K7QMP-3XWRT-9HBDC-V2NFA: about 98 random bits, so it can't be guessed."""
    letters = "".join(secrets.choice(_CODE_LETTERS) for _ in range(20))
    return "-".join(letters[i : i + 5] for i in range(0, 20, 5))


def hash_recovery_code(code: str) -> str:
    # Spaces, dashes and small letters don't matter when you type it. A fast hash is enough here,
    # as with connector keys: the code is random, so there is no list of likely guesses.
    letters = "".join(c for c in code.upper() if c.isalnum())
    return hashlib.sha256(letters.encode()).hexdigest()


def check_recovery_code(stored: str, code: str) -> bool:
    return bool(stored) and hmac.compare_digest(stored, hash_recovery_code(code))


def create_token(user_id: int, version: int = 0) -> str:
    settings = get_settings()
    now = utcnow()
    payload = {
        "sub": str(user_id),  # whose token this is
        "ver": version,  # must match the user's token_version, or the token is refused
        "iat": now,  # issued at
        "exp": now + timedelta(minutes=settings.token_minutes),  # PyJWT rejects it after this
    }
    return jwt.encode(payload, settings.secret_key, algorithm=_ALGORITHM)


def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    session: Annotated[Session, Depends(get_session)],
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not logged in",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # algorithms=[...] is a list on purpose: never let the token choose its own algorithm.
        payload = jwt.decode(token, get_settings().secret_key, algorithms=[_ALGORITHM])
        user_id = int(payload["sub"])
    except jwt.InvalidTokenError, KeyError, ValueError:
        raise unauthorized from None
    user = session.get(User, user_id)
    # A valid token, but the account was deleted or its password changed since.
    if user is None or payload.get("ver", 0) != user.token_version:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
SessionDep = Annotated[Session, Depends(get_session)]
