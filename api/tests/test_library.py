"""The ready-made decks: every card is valid, and installing twice is harmless."""

import pytest

from app.models import CardCreate
from app.starter import load_library

DECKS = load_library().values()


@pytest.mark.parametrize("deck", DECKS, ids=lambda d: d.slug)
def test_every_card_in_the_library_is_usable(deck):
    assert deck.name and deck.description and deck.group
    fronts = [c["front"] for c in deck.cards]
    assert len(deck.cards) >= 20
    assert len(set(fronts)) == len(fronts), "the same question twice"
    for card in deck.cards:
        CardCreate.model_validate(card)
        assert card["tag"]


def test_installing_twice_updates_instead_of_duplicating(client, pro):
    slug = next(iter(load_library()))
    first = client.post(f"/api/library/{slug}", headers=pro).json()
    second = client.post(f"/api/library/{slug}", headers=pro).json()
    assert first["added"] == second["unchanged"] > 0
    assert first["deck_id"] == second["deck_id"] and second["added"] == 0
    row = next(d for d in client.get("/api/library", headers=pro).json() if d["slug"] == slug)
    assert row["installed_deck_id"] == first["deck_id"]


def test_unknown_library_deck(client, pro):
    assert client.post("/api/library/nope", headers=pro).status_code == 404
