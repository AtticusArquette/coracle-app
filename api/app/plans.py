"""Free and Pro limits, enforced by the API (the web app only shows them).

EDITION decides whether any of this applies. In the personal edition everyone is Pro. In the
commercial edition a user's own plan counts, and the limits come from settings (.env).
"""

from fastapi import HTTPException, status
from sqlmodel import Session, func, select

from app.config import get_settings
from app.models import Card, Deck, Plan, User


def effective_plan(user: User) -> Plan:
    return Plan.PRO if get_settings().edition == "personal" else user.plan


def is_pro(user: User) -> bool:
    return effective_plan(user) is Plan.PRO


def require_pro(user: User, feature: str) -> None:
    if not is_pro(user):
        raise HTTPException(status.HTTP_403_FORBIDDEN, f"{feature} is a Pro feature.")


def max_decks(user: User) -> int | None:
    """How many decks this user may have; None means no limit."""
    return None if is_pro(user) else get_settings().free_max_decks


def max_cards_per_deck(user: User) -> int | None:
    return None if is_pro(user) else get_settings().free_max_cards_per_deck


def _limit_reached(what: str, limit: int) -> HTTPException:
    # 403: the request is understood but not allowed on this plan.
    return HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"The free plan allows {limit} {what}. Upgrade to Pro for unlimited.",
    )


def _server_limit(what: str, limit: int) -> HTTPException:
    # Nothing to do with plans: a ceiling for everyone, so the database can't be filled up.
    return HTTPException(
        status.HTTP_403_FORBIDDEN, f"This server allows {limit} {what} for each account."
    )


def check_can_add_deck(session: Session, user: User) -> None:
    settings = get_settings()
    count = session.exec(select(func.count()).where(Deck.owner_id == user.id)).one()
    if settings.public and count >= settings.max_decks_each:
        raise _server_limit("decks", settings.max_decks_each)
    limit = max_decks(user)
    if limit is None:
        return
    if count >= limit:
        raise _limit_reached("decks", limit)


def check_can_add_cards(session: Session, user: User, deck: Deck, adding: int = 1) -> None:
    settings = get_settings()
    if settings.public:
        mine = select(func.count()).select_from(Card).join(Deck).where(Deck.owner_id == user.id)
        most = settings.max_cards_guest if user.guest else settings.max_cards_each
        if session.exec(mine).one() + adding > most:
            raise _server_limit("cards", most)
    limit = max_cards_per_deck(user)
    if limit is None:
        return
    count = session.exec(select(func.count()).where(Card.deck_id == deck.id)).one()
    if count + adding > limit:
        raise _limit_reached("cards per deck", limit)
