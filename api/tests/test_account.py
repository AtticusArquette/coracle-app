"""Settings, passwords, your data, and leaving."""

from sqlmodel import Session, func, select

from app import db
from app.models import ApiKey, Card, Deck, ReviewLog, User

PASSWORD = "correct horse battery"


def test_settings_change_only_what_is_sent(client, auth):
    r = client.patch("/api/account/settings", json={"new_per_day": 7}, headers=auth)
    assert (r.json()["new_per_day"], r.json()["timezone"]) == (7, "Europe/London")
    bad = [{"timezone": "Mars/Base"}, {"new_per_day": -1}, {"desired_retention": 1.0}]
    for body in bad:
        assert client.patch("/api/account/settings", json=body, headers=auth).status_code == 422


def test_changing_the_password_logs_out_other_devices(client, auth):
    body = {"current_password": "wrong", "new_password": "a new long one"}
    assert client.post("/api/account/password", json=body, headers=auth).status_code == 403
    body["current_password"] = PASSWORD
    r = client.post("/api/account/password", json=body, headers=auth)
    assert r.status_code == 200
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    fresh = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=fresh).status_code == 200


def test_export_and_delete_cover_everything(client, pro):
    deck_id = client.post("/api/decks", json={"name": "D"}, headers=pro).json()["id"]
    card = client.post(
        f"/api/decks/{deck_id}/cards", json={"front": "q", "back": "a"}, headers=pro
    ).json()
    client.post(f"/api/review/cards/{card['id']}", json={"grade": 3}, headers=pro)
    client.post("/api/account/keys", json={"name": "k"}, headers=pro)

    data = client.get("/api/account/export", headers=pro).json()
    assert data["decks"][0]["cards"][0]["front"] == "q" and len(data["reviews"]) == 1
    assert "password_hash" not in str(data)

    url = "/api/account/delete"
    assert client.post(url, json={"password": "wrong"}, headers=pro).status_code == 403
    assert client.post(url, json={"password": PASSWORD}, headers=pro).status_code == 204
    assert client.get("/api/auth/me", headers=pro).status_code == 401
    with Session(db._engine) as s:
        for table in (User, Deck, Card, ReviewLog, ApiKey):
            assert s.exec(select(func.count()).select_from(table)).one() == 0


def test_you_cannot_revoke_someone_elses_key(client, pro):
    from tests.conftest import register_and_login

    key = client.post("/api/account/keys", json={"name": "k"}, headers=pro).json()
    other = register_and_login(client, "raj-example")
    assert client.delete(f"/api/account/keys/{key['id']}", headers=other).status_code == 404
