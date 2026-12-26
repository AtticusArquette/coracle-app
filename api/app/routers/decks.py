"""Decks and their cards. Every query is filtered by owner: you only ever see your own."""

from typing import Literal

from fastapi import APIRouter, Response, status
from sqlalchemy import ColumnElement
from sqlmodel import Session, col, delete, func, select, update

from app.access import own_card, own_deck
from app.importing import export, merge_cards, parse
from app.models import (
    Card,
    CardCreate,
    CardRead,
    CardUpdate,
    Deck,
    DeckCreate,
    DeckRead,
    DeckUpdate,
    ImportIn,
    ImportResult,
    LevelProgress,
    ReviewLog,
    User,
)
from app.plans import check_can_add_cards, check_can_add_deck, require_pro
from app.security import CurrentUser, SessionDep
from app.study import level_progress, queue_counts

router = APIRouter(prefix="/api/decks", tags=["decks"])


def _deck_read(session: Session, user: User, deck: Deck) -> DeckRead:
    count = session.exec(select(func.count()).where(Card.deck_id == deck.id)).one()
    waiting = queue_counts(session, user, deck.id)
    return DeckRead.model_validate(
        deck,
        update={
            "card_count": count,
            "due_count": waiting.due + waiting.learning,
            "new_count": waiting.new,
        },
    )


def _forget_cards(session: Session, *which: ColumnElement[bool]) -> None:
    """Delete cards, but keep their review history (without the link) for streaks and stats."""
    ids = select(Card.id).where(*which)
    session.exec(
        update(ReviewLog).where(col(ReviewLog.card_id).in_(ids)).values(card_id=None, deck_id=None)
    )
    session.exec(delete(Card).where(*which))


# ---------- decks ----------


@router.get("", response_model=list[DeckRead])
def list_decks(user: CurrentUser, session: SessionDep) -> list[DeckRead]:
    decks = session.exec(select(Deck).where(Deck.owner_id == user.id).order_by(col(Deck.id))).all()
    return [_deck_read(session, user, d) for d in decks]


@router.post("", response_model=DeckRead, status_code=status.HTTP_201_CREATED)
def create_deck(body: DeckCreate, user: CurrentUser, session: SessionDep) -> DeckRead:
    check_can_add_deck(session, user)
    assert user.id is not None  # noqa: S101
    deck = Deck(owner_id=user.id, **body.model_dump())
    session.add(deck)
    session.commit()
    session.refresh(deck)
    return _deck_read(session, user, deck)


@router.get("/{deck_id}", response_model=DeckRead)
def get_deck(deck_id: int, user: CurrentUser, session: SessionDep) -> DeckRead:
    return _deck_read(session, user, own_deck(session, user, deck_id))


@router.patch("/{deck_id}", response_model=DeckRead)
def update_deck(deck_id: int, body: DeckUpdate, user: CurrentUser, session: SessionDep) -> DeckRead:
    deck = own_deck(session, user, deck_id)
    # exclude_unset: only the fields the client actually sent.
    deck.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(deck)
    session.commit()
    session.refresh(deck)
    return _deck_read(session, user, deck)


@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(deck_id: int, user: CurrentUser, session: SessionDep) -> Response:
    deck = own_deck(session, user, deck_id)
    _forget_cards(session, col(Card.deck_id) == deck.id)
    session.delete(deck)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{deck_id}/levels", response_model=list[LevelProgress])
def deck_levels(deck_id: int, user: CurrentUser, session: SessionDep) -> list[LevelProgress]:
    return level_progress(session, user, own_deck(session, user, deck_id))


# ---------- cards ----------


@router.get("/{deck_id}/cards", response_model=list[CardRead])
def list_cards(deck_id: int, user: CurrentUser, session: SessionDep) -> list[Card]:
    deck = own_deck(session, user, deck_id)
    return list(
        session.exec(select(Card).where(Card.deck_id == deck.id).order_by(col(Card.id))).all()
    )


@router.post("/{deck_id}/cards", response_model=CardRead, status_code=status.HTTP_201_CREATED)
def create_card(deck_id: int, body: CardCreate, user: CurrentUser, session: SessionDep) -> Card:
    deck = own_deck(session, user, deck_id)
    check_can_add_cards(session, user, deck)
    assert deck.id is not None  # noqa: S101
    card = Card(deck_id=deck.id, **body.model_dump())
    session.add(card)
    session.commit()
    session.refresh(card)
    return card


@router.post(
    "/{deck_id}/cards/bulk", response_model=list[CardRead], status_code=status.HTTP_201_CREATED
)
def create_cards_bulk(
    deck_id: int, body: list[CardCreate], user: CurrentUser, session: SessionDep
) -> list[Card]:
    # For adding many cards at once from a script, and for the MCP add_cards
    # tool. All or nothing: one commit, and the limit is checked for the whole batch.
    deck = own_deck(session, user, deck_id)
    check_can_add_cards(session, user, deck, adding=len(body))
    assert deck.id is not None  # noqa: S101
    cards = [Card(deck_id=deck.id, **c.model_dump()) for c in body]
    session.add_all(cards)
    session.commit()
    for card in cards:
        session.refresh(card)
    return cards


@router.patch("/{deck_id}/cards/{card_id}", response_model=CardRead)
def update_card(
    deck_id: int, card_id: int, body: CardUpdate, user: CurrentUser, session: SessionDep
) -> Card:
    card = own_card(session, user, card_id, deck_id)
    card.sqlmodel_update(body.model_dump(exclude_unset=True))
    session.add(card)
    session.commit()
    session.refresh(card)
    return card


@router.delete("/{deck_id}/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_card(deck_id: int, card_id: int, user: CurrentUser, session: SessionDep) -> Response:
    card = own_card(session, user, card_id, deck_id)
    _forget_cards(session, col(Card.id) == card.id)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- import and export ----------


@router.post("/{deck_id}/import", response_model=ImportResult)
def import_cards(
    deck_id: int, body: ImportIn, user: CurrentUser, session: SessionDep
) -> ImportResult:
    deck = own_deck(session, user, deck_id)
    require_pro(user, "Import")
    return merge_cards(session, user, deck, parse(body.format, body.text))


@router.get("/{deck_id}/export")
def export_cards(
    deck_id: int, user: CurrentUser, session: SessionDep, format: Literal["csv", "tsv", "md"]
) -> Response:
    deck = own_deck(session, user, deck_id)
    require_pro(user, "Export")
    cards = session.exec(select(Card).where(Card.deck_id == deck.id).order_by(col(Card.id))).all()
    return Response(export(cards, format), media_type="text/plain; charset=utf-8")
