"""Decks and cards: create, read, update, delete, and only ever your own."""

from fastapi.testclient import TestClient

from tests.conftest import register_and_login


def make_deck(client: TestClient, auth: dict[str, str], name: str = "CKA") -> int:
    r = client.post("/api/decks", json={"name": name}, headers=auth)
    assert r.status_code == 201
    return int(r.json()["id"])


def test_deck_crud(client: TestClient, auth: dict[str, str]):
    deck_id = make_deck(client, auth)
    assert client.get("/api/decks", headers=auth).json()[0]["name"] == "CKA"

    r = client.patch(
        f"/api/decks/{deck_id}", json={"description": "Kubernetes admin"}, headers=auth
    )
    assert r.json()["name"] == "CKA"  # unchanged: PATCH only touches what was sent
    assert r.json()["description"] == "Kubernetes admin"

    assert client.delete(f"/api/decks/{deck_id}", headers=auth).status_code == 204
    assert client.get(f"/api/decks/{deck_id}", headers=auth).status_code == 404


def test_cards_crud_and_card_count(client: TestClient, auth: dict[str, str]):
    deck_id = make_deck(client, auth)
    r = client.post(
        f"/api/decks/{deck_id}/cards",
        json={"front": "Exit code 137?", "back": "OOMKilled: 128 + SIGKILL (9)"},
        headers=auth,
    )
    assert r.status_code == 201
    card_id = r.json()["id"]
    assert client.get(f"/api/decks/{deck_id}", headers=auth).json()["card_count"] == 1

    r = client.patch(
        f"/api/decks/{deck_id}/cards/{card_id}", json={"back": "OOMKilled (128 + 9)"}, headers=auth
    )
    assert r.json()["front"] == "Exit code 137?"
    assert r.json()["back"] == "OOMKilled (128 + 9)"

    assert client.delete(f"/api/decks/{deck_id}/cards/{card_id}", headers=auth).status_code == 204
    assert client.get(f"/api/decks/{deck_id}/cards", headers=auth).json() == []


def test_bulk_add(client: TestClient, auth: dict[str, str]):
    deck_id = make_deck(client, auth)
    cards = [{"front": f"Q{i}", "back": f"A{i}"} for i in range(5)]
    r = client.post(f"/api/decks/{deck_id}/cards/bulk", json=cards, headers=auth)
    assert r.status_code == 201 and len(r.json()) == 5


def test_you_cannot_see_or_change_someone_elses_deck(client: TestClient, auth: dict[str, str]):
    deck_id = make_deck(client, auth)
    other = register_and_login(client, "raj-example")
    assert client.get("/api/decks", headers=other).json() == []
    # 404 rather than 403, so the other user can't even learn that the deck exists.
    assert client.get(f"/api/decks/{deck_id}", headers=other).status_code == 404
    assert client.delete(f"/api/decks/{deck_id}", headers=other).status_code == 404
    assert (
        client.post(
            f"/api/decks/{deck_id}/cards", json={"front": "x", "back": "y"}, headers=other
        ).status_code
        == 404
    )
