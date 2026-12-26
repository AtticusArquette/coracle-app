"""Accounts: register, log in, and who-am-I."""

from fastapi.testclient import TestClient

from tests.conftest import register_and_login


def test_register_returns_the_user_without_the_password(client: TestClient):
    r = client.post(
        "/api/auth/register", json={"username": "Ana-Example", "password": "longenough"}
    )
    assert r.status_code == 201
    body = r.json()
    assert body["username"] == "ana-example"  # stored lower-case
    assert body["plan"] == "free"
    assert "password" not in body and "password_hash" not in body


def test_duplicate_username_is_refused(client: TestClient):
    register_and_login(client)
    r = client.post(
        "/api/auth/register", json={"username": "ana-example", "password": "longenough"}
    )
    assert r.status_code == 409


def test_short_password_and_email_address_are_refused(client: TestClient):
    assert (
        client.post("/api/auth/register", json={"username": "abc", "password": "short"}).status_code
        == 422
    )
    assert (
        client.post(
            "/api/auth/register", json={"username": "me@example.com", "password": "longenough"}
        ).status_code
        == 422
    )


def test_wrong_password_and_unknown_username_get_the_same_answer(client: TestClient):
    register_and_login(client)
    wrong_pw = client.post(
        "/api/auth/login", data={"username": "ana-example", "password": "nope-nope"}
    )
    no_user = client.post(
        "/api/auth/login", data={"username": "who-example", "password": "nope-nope"}
    )
    assert wrong_pw.status_code == no_user.status_code == 401
    assert wrong_pw.json() == no_user.json()


def test_me_needs_a_valid_token(client: TestClient, auth: dict[str, str]):
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get("/api/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401
    )
    r = client.get("/api/auth/me", headers=auth)
    assert r.status_code == 200 and r.json()["username"] == "ana-example"
