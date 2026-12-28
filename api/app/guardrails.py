"""What protects Coracle when it is on the public internet.

All of this depends on settings.public, which switches itself on when it notices it is running
on Railway (see config.py), so it can't be forgotten. On your laptop or tailnet it stays off.

Counts are kept in this process's memory. That is fine for one copy of the API; with two, each
would keep its own count and the limits would in effect double.
"""

import hmac
import time
from collections import deque

from fastapi import HTTPException, Request, status
from sqlmodel import Session, col, func, select
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import get_settings
from app.models import User

MINUTE = 60.0


class RateLimiter:
    """At most `limit` events per key in the last `seconds` (a sliding window)."""

    def __init__(self, limit: int, seconds: float) -> None:
        self.limit = limit
        self.seconds = seconds
        self._events: dict[str, deque[float]] = {}

    def _recent(self, key: str) -> deque[float]:
        events = self._events.setdefault(key, deque())
        oldest = time.monotonic() - self.seconds
        while events and events[0] < oldest:
            events.popleft()
        return events

    def blocked(self, key: str) -> bool:
        return len(self._recent(key)) >= self.limit

    def add(self, key: str) -> None:
        if len(self._events) > 10_000:  # someone is inventing keys: drop the finished ones
            for old in list(self._events):
                if not self._recent(old):
                    del self._events[old]
        self._recent(key).append(time.monotonic())

    def clear(self) -> None:
        self._events.clear()


requests = RateLimiter(300, MINUTE)  # per address. Studying fast is about 60 a minute
signups = RateLimiter(10, 60 * MINUTE)  # per address, so the invite code can't be guessed
guests = RateLimiter(10, 60 * MINUTE)  # new guests, per address
wrong_here = RateLimiter(5, 15 * MINUTE)  # wrong passwords, per address and account
wrong_address = RateLimiter(20, 15 * MINUTE)  # per address, over all accounts
wrong_account = RateLimiter(50, 60 * MINUTE)  # per account, over all addresses
wrong_keys = RateLimiter(10, 60 * MINUTE)  # per account, so the Hidden Booty key can't be guessed
ALL = (requests, signups, guests, wrong_here, wrong_address, wrong_account, wrong_keys)


def client_address(scope: Scope) -> str:
    # Railway's edge puts the visitor's address in X-Real-IP. Anywhere else that header could be
    # typed in by the visitor, so it is only believed there.
    if get_settings().public:
        forwarded = dict(scope["headers"]).get(b"x-real-ip")
        if forwarded:
            return str(forwarded.decode("latin-1"))
    client = scope.get("client")
    return str(client[0]) if client else "unknown"


def _too_many(message: str) -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, message)


# ---------- logging in ----------


def check_can_try_password(request: Request, username: str) -> None:
    """Call before checking a password: hashing is slow on purpose, so it is worth guarding."""
    if not get_settings().public:
        return
    address = client_address(request.scope)
    if (
        wrong_here.blocked(f"{address} {username}")
        or wrong_address.blocked(address)
        or wrong_account.blocked(username)
    ):
        raise _too_many("Too many wrong passwords. Wait 15 minutes and try again.")


def note_wrong_password(request: Request, username: str) -> None:
    address = client_address(request.scope)
    wrong_here.add(f"{address} {username}")
    wrong_address.add(address)
    wrong_account.add(username)


# ---------- signing up ----------


def signup_mode() -> str:
    """open, code (an invite code is needed) or closed."""
    settings = get_settings()
    if settings.signup_code:
        return "code"
    return "open" if settings.signups_open or not settings.public else "closed"


def check_can_sign_up(request: Request, session: Session, code: str) -> None:
    settings = get_settings()
    mode = signup_mode()
    if mode == "closed":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "New accounts are closed")
    if settings.public:
        address = client_address(request.scope)
        if signups.blocked(address):
            raise _too_many("Too many attempts. Try again in an hour.")
        signups.add(address)
    # compare_digest takes the same time wherever the first wrong letter is, so the time a
    # guess takes says nothing about how close it was.
    if mode == "code" and not hmac.compare_digest(code.encode(), settings.signup_code.encode()):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "That invite code isn't right")
    if settings.public:
        accounts = session.exec(
            select(func.count()).select_from(User).where(~col(User.guest))
        ).one()
        if accounts >= settings.max_accounts:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Coracle is full at the moment")


def check_can_be_guest(request: Request) -> None:
    # Only where any stranger could make an account anyway.
    if signup_mode() != "open":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You need an account here")
    if get_settings().public:
        address = client_address(request.scope)
        if guests.blocked(address):
            raise _too_many("Too many attempts. Try again in an hour.")
        guests.add(address)


# ---------- the locked deck ----------


def check_booty_key(user_id: int, key: str) -> None:
    if wrong_keys.blocked(str(user_id)):
        raise _too_many("Too many wrong keys. Try again in an hour.")
    expected = get_settings().booty_key
    if not expected or not hmac.compare_digest(key.encode(), expected.encode()):
        wrong_keys.add(str(user_id))
        raise HTTPException(status.HTTP_403_FORBIDDEN, "That key doesn't fit the lock")


# ---------- every request ----------


class Guard:
    """ASGI middleware: runs before anything else sees the request."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and get_settings().public:
            path: str = scope["path"]
            refusal: JSONResponse | None = None
            if path.startswith(("/api/docs", "/api/openapi")):
                refusal = JSONResponse({"detail": "Not Found"}, 404)  # no map for strangers
            elif path not in ("/api/healthz", "/api/readyz"):
                address = client_address(scope)
                if requests.blocked(address):
                    refusal = JSONResponse(
                        {"detail": "Too many requests. Slow down a little."},
                        429,
                        {"Retry-After": "60"},
                    )
                else:
                    requests.add(address)
            if refusal is not None:
                await refusal(scope, receive, send)
                return
        await self.app(scope, receive, send)
