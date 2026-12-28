"""Guests: people who pressed Skip login.

A guest is an ordinary account that nobody has a password for, so decks, study and exams all work
as they do for everyone. The browser keeps its login for one tab only. When that login runs out
nobody can get back in, so the account is deleted soon afterwards. Choosing a username and
password before then turns the same account into a permanent one.
"""

import asyncio
import logging
import secrets
from datetime import timedelta

from fastapi import HTTPException, Request, status
from sqlmodel import Session, col, delete, func, select

from app.config import get_settings
from app.db import get_engine
from app.guardrails import check_can_be_guest
from app.models import ApiKey, Card, Deck, ExamAttempt, ReviewLog, User, utcnow
from app.security import hash_password

HOUR = 60 * 60
log = logging.getLogger(__name__)


def delete_users(session: Session, ids: list[int]) -> None:
    """Delete these accounts and everything in them. The caller commits."""
    decks = select(Deck.id).where(col(Deck.owner_id).in_(ids))
    # Children first: a row can't be deleted while another still points at it.
    session.exec(delete(ReviewLog).where(col(ReviewLog.user_id).in_(ids)))
    session.exec(delete(ExamAttempt).where(col(ExamAttempt.user_id).in_(ids)))
    session.exec(delete(ApiKey).where(col(ApiKey.user_id).in_(ids)))
    session.exec(delete(Card).where(col(Card.deck_id).in_(decks)))
    session.exec(delete(Deck).where(col(Deck.owner_id).in_(ids)))
    session.exec(delete(User).where(col(User.id).in_(ids)))


def delete_old_guests(session: Session) -> int:
    # An hour more than a login lasts, so nobody loses a deck they are still looking at.
    oldest = utcnow() - timedelta(minutes=get_settings().token_minutes + 60)
    old = session.exec(select(User.id).where(col(User.guest), col(User.created_at) < oldest)).all()
    ids = [i for i in old if i is not None]
    if ids:
        delete_users(session, ids)
        session.commit()
    return len(ids)


def new_guest(session: Session, request: Request) -> User:
    check_can_be_guest(request)
    delete_old_guests(session)
    count = session.exec(select(func.count()).select_from(User).where(col(User.guest))).one()
    if count >= get_settings().max_guests:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Lots of people are trying Coracle at the moment. Try again later, or make an account.",
        )
    user = User(
        username=f"guest-{secrets.token_hex(8)}",
        password_hash=hash_password(secrets.token_urlsafe(32)),  # thrown away: nobody knows it
        guest=True,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


def _clean_up() -> None:
    with Session(get_engine()) as session:
        delete_old_guests(session)


async def clean_up_hourly() -> None:
    """Runs for as long as the app does (see main.py)."""
    while True:
        try:
            await asyncio.to_thread(_clean_up)
        except Exception:  # such as the database restarting: try again next time
            log.exception("Couldn't delete old guests")
        await asyncio.sleep(HOUR)
