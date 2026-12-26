"""Free-tier limits: enforced by the API, lifted for Pro."""

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import db
from app.models import Plan, User

LIMIT_MSG = "The free plan allows 100 cards per deck. Upgrade to Pro for unlimited."


def _new_deck(client: TestClient, auth: dict[str, str], name: str) -> int:
    r = client.post("/api/decks", json={"name": name}, headers=auth)
    assert r.status_code == 201
    return r.json()["id"]


def _bulk(client, auth, deck_id: int, n: int):
    cards = [{"front": f"Q{i}", "back": "A"} for i in range(n)]
    return client.post(f"/api/decks/{deck_id}/cards/bulk", json=cards, headers=auth)


def test_free_plan_stops_at_three_decks(client: TestClient, auth: dict[str, str]):
    for i in range(3):
        assert (
            client.post("/api/decks", json={"name": f"Deck {i}"}, headers=auth).status_code == 201
        )
    r = client.post("/api/decks", json={"name": "One too many"}, headers=auth)
    assert r.status_code == 403
    assert "free plan allows 3 decks" in r.json()["detail"]


def test_bulk_add_is_refused_whole_if_it_would_pass_the_card_limit(
    client: TestClient, auth: dict[str, str]
):
    deck_id = client.post("/api/decks", json={"name": "Big"}, headers=auth).json()["id"]
    cards = [{"front": f"Q{i}", "back": "A"} for i in range(101)]
    r = client.post(f"/api/decks/{deck_id}/cards/bulk", json=cards, headers=auth)
    assert r.status_code == 403
    # All or nothing: not even the first 100 were added.
    assert client.get(f"/api/decks/{deck_id}", headers=auth).json()["card_count"] == 0


def test_pro_has_no_deck_limit(client: TestClient, auth: dict[str, str]):
    assert db._engine is not None
    with Session(db._engine) as session:
        user = session.exec(select(User)).one()
        user.plan = Plan.PRO  # v0.5: Stripe's webhook will do this
        session.add(user)
        session.commit()
    for i in range(5):
        assert (
            client.post("/api/decks", json={"name": f"Deck {i}"}, headers=auth).status_code == 201
        )


def _make_pro() -> None:
    assert db._engine is not None
    with Session(db._engine) as session:
        user = session.exec(select(User)).one()
        user.plan = Plan.PRO  # v0.5: Stripe's webhook will do this
        session.add(user)
        session.commit()


def test_pro_has_no_card_limit(client, auth):  # kills max_cards_per_deck_1
    _make_pro()
    deck_id = _new_deck(client, auth, "Huge")
    assert _bulk(client, auth, deck_id, 101).status_code == 201
    r = client.get(f"/api/decks/{deck_id}", headers=auth)
    assert r.json()["card_count"] == 101


def test_bulk_add_up_to_exactly_the_card_limit_is_allowed(client, auth):  # kills _11
    deck_id = _new_deck(client, auth, "Full")
    assert _bulk(client, auth, deck_id, 100).status_code == 201


def test_single_card_add_stops_at_the_limit(client, auth):  # kills _1 (adding=2)
    deck_id = _new_deck(client, auth, "Nearly")
    assert _bulk(client, auth, deck_id, 99).status_code == 201
    one = {"front": "Q", "back": "A"}
    assert client.post(f"/api/decks/{deck_id}/cards", json=one, headers=auth).status_code == 201
    r = client.post(f"/api/decks/{deck_id}/cards", json=one, headers=auth)
    assert r.status_code == 403
    assert r.json()["detail"] == LIMIT_MSG  # kills _12, _13, _16, _17


def test_card_limit_is_per_deck(client, auth):  # kills _7, _9
    full = _new_deck(client, auth, "A")
    assert _bulk(client, auth, full, 100).status_code == 201
    other = _new_deck(client, auth, "B")
    assert _bulk(client, auth, other, 1).status_code == 201
