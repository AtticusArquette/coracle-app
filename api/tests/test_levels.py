"""Levels: grading the library, upgrading decks from before levels, order and progress."""

import pytest
from sqlmodel import Session, select

from app import db
from app.importing import content_hash, merge_cards
from app.models import Card, CardCreate, Deck, User
from app.starter import load_library


@pytest.mark.parametrize("deck", load_library().values(), ids=lambda d: d.slug)
def test_every_library_card_has_a_level(deck):
    assert len(deck.levels) == 3 and all(deck.levels)
    levels = [c["level"] for c in deck.cards]
    assert set(levels) == {"1", "2", "3"}
    assert all(levels.count(n) >= 5 for n in "123"), "a level too thin to mean anything"


OLD = {"front": "Q?", "back": "A", "tag": "T", "answers": "", "check_mode": ""}
NEW = OLD | {"level": "2", "objective": "CKA: Storage"}


@pytest.fixture
def old_deck(client, pro):
    """A deck installed before levels existed, with one card already studied."""
    with Session(db._engine) as session:
        user = session.exec(select(User)).one()
        deck = Deck(owner_id=user.id, name="Old")
        session.add(deck)
        session.commit()
        merge_cards(session, user, deck, [OLD])
        card = session.exec(select(Card)).one()
        card.state, card.reps, card.interval_days = "review", 7, 30
        session.add(card)
        session.commit()
        yield session, user, deck, card


def test_a_card_without_a_level_keeps_the_hash_it_had_in_1_1():
    # sha256 of "A", "T", "" and "" joined by \x1f, as 1.1.0 stored it.
    before = "5a73128e3f7846ff997b264058d5e140e0092520c434edef1545a9c51aa3d22d"
    assert content_hash(CardCreate.model_validate(OLD)) == before
    assert content_hash(CardCreate.model_validate(NEW)) != before


def test_levels_arrive_without_touching_your_progress(old_deck):
    session, user, deck, card = old_deck
    assert merge_cards(session, user, deck, [NEW]).updated == 1
    session.refresh(card)
    assert (card.level, card.objective) == (2, "CKA: Storage")
    assert (card.state, card.reps, card.interval_days) == ("review", 7, 30)
    assert merge_cards(session, user, deck, [NEW]).unchanged == 1


def test_a_card_you_edited_keeps_your_words_and_gets_the_level(old_deck):
    session, user, deck, card = old_deck
    card.back = "My own answer"
    session.add(card)
    session.commit()
    assert merge_cards(session, user, deck, [NEW]).kept_yours == 1
    session.refresh(card)
    assert (card.back, card.level) == ("My own answer", 2)


def test_new_cards_come_level_by_level_and_can_be_filtered(client, pro):
    deck = client.post("/api/decks", json={"name": "D"}, headers=pro).json()["id"]
    cards = [{"front": f"q{n}", "back": "a", "level": n} for n in (3, 1, 2, 1)]
    client.post(f"/api/decks/{deck}/cards/bulk", json=cards, headers=pro)

    def fronts(url):
        found = client.get(url, headers=pro).json()
        return [c["front"] for c in (found if isinstance(found, list) else found["cards"])]

    assert fronts("/api/review/queue") == ["q1", "q1", "q2", "q3"]
    assert fronts(f"/api/review/queue?deck_id={deck}&level=3") == ["q3"]
    assert fronts(f"/api/review/practice?deck_id={deck}&level=2") == ["q2"]


def test_level_progress(client, pro):
    deck = client.post("/api/library/kubernetes", headers=pro).json()["deck_id"]
    url = f"/api/decks/{deck}/levels"
    rows = client.get(url, headers=pro).json()
    assert [r["name"] for r in rows] == ["KCNA", "CKA and CKAD", "CKS: security"]
    assert not any(r["cleared"] or r["learned"] for r in rows)
    with Session(db._engine) as session:
        for card in session.exec(select(Card).where(Card.level == 1)):
            card.state = "review"
            session.add(card)
        session.commit()
    first, second, _ = client.get(url, headers=pro).json()
    assert first["cleared"] and first["learned"] == first["cards"] and not second["cleared"]
    assert client.get("/api/decks/999/levels", headers=pro).status_code == 404
