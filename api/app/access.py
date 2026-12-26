"""Fetching a deck or card, but only if it belongs to you."""

from fastapi import HTTPException, status
from sqlmodel import Session

from app.models import Card, Deck, User


def own_deck(session: Session, user: User, deck_id: int) -> Deck:
    deck = session.get(Deck, deck_id)
    # 404, not 403, for someone else's deck: don't confirm that it exists.
    if deck is None or deck.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    return deck


def own_card(session: Session, user: User, card_id: int, deck_id: int | None = None) -> Card:
    card = session.get(Card, card_id)
    if card is None or (deck_id is not None and card.deck_id != deck_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Card not found")
    own_deck(session, user, card.deck_id)
    return card
