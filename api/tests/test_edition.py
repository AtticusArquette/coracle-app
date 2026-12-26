"""The personal edition has no limits; the commercial one keeps Pro features for Pro."""

from app.config import get_settings


def test_personal_edition_makes_everyone_pro(client, auth, monkeypatch):
    monkeypatch.setenv("EDITION", "personal")
    get_settings.cache_clear()
    assert client.get("/api/auth/me", headers=auth).json()["plan"] == "pro"
    for i in range(12):
        assert client.post("/api/decks", json={"name": f"{i}"}, headers=auth).status_code == 201


def test_free_plan_is_refused_pro_features(client, auth):
    deck_id = client.post("/api/decks", json={"name": "D"}, headers=auth).json()["id"]
    refused = [
        client.patch("/api/account/settings", json={"scheduler": "fsrs"}, headers=auth),
        client.post("/api/account/keys", json={"name": "k"}, headers=auth),
        client.get(f"/api/decks/{deck_id}/export?format=csv", headers=auth),
        client.post(
            f"/api/decks/{deck_id}/import", json={"format": "md", "text": "**a** b"}, headers=auth
        ),
    ]
    assert [r.status_code for r in refused] == [403] * 4
    assert "history" not in client.get("/api/review/stats", headers=auth).json()
