"""Skip login: a temporary account with everything in it."""

from datetime import timedelta

import pytest
from sqlmodel import Session, select

from app import db
from app.config import get_settings
from app.guests import delete_old_guests
from app.models import Card, Deck, ExamAttempt, ReviewLog, User, utcnow
from tests.conftest import register_and_login
from tests.test_guardrails import public, sign_up  # noqa: F401  # public is a fixture

NEW = {"username": "sam-example", "password": "correct horse battery"}


@pytest.fixture
def guest(client):
    r = client.post("/api/auth/guest")
    assert r.status_code == 201
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def study_one(client, headers):
    deck_id = client.post("/api/library/docker", headers=headers).json()["deck_id"]
    card = client.get("/api/review/queue", headers=headers).json()["cards"][0]
    body = {"grade": 3, "duration_ms": 900}
    r = client.post(f"/api/review/cards/{card['id']}", json=body, headers=headers)
    assert r.status_code == 200
    return deck_id


def test_a_guest_can_study(client, guest):
    me = client.get("/api/auth/me", headers=guest).json()
    assert me["guest"] is True
    study_one(client, guest)
    assert client.get("/api/review/stats", headers=guest).json()["total_reviews"] == 1
    assert client.get("/api/exams/docker", headers=guest).status_code == 200


def test_two_guests_are_strangers(client, guest):
    deck_id = study_one(client, guest)
    other = client.post("/api/auth/guest").json()["access_token"]
    r = client.get(f"/api/decks/{deck_id}", headers={"Authorization": f"Bearer {other}"})
    assert r.status_code == 404


def test_making_an_account_keeps_everything(client, guest):
    deck_id = study_one(client, guest)
    r = client.post("/api/auth/keep", json=NEW, headers=guest)
    assert r.status_code == 201
    assert r.json()["guest"] is False
    assert r.json()["recovery_code"]
    form = {"username": NEW["username"], "password": NEW["password"]}
    token = client.post("/api/auth/login", data=form).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get(f"/api/decks/{deck_id}", headers=headers).status_code == 200
    assert client.get("/api/review/stats", headers=headers).json()["total_reviews"] == 1


def test_keep_is_only_for_guests_and_free_names(client, auth, guest):
    assert client.post("/api/auth/keep", json=NEW, headers=auth).status_code == 409
    taken = NEW | {"username": "ana-example"}
    assert client.post("/api/auth/keep", json=taken, headers=guest).status_code == 409
    assert client.get("/api/auth/me", headers=guest).json()["guest"] is True


def test_leaving_deletes_the_guest_but_never_an_account(client, auth, guest):
    study_one(client, guest)
    assert client.delete("/api/auth/guest", headers=guest).status_code == 204
    assert client.get("/api/auth/me", headers=guest).status_code == 401
    assert client.delete("/api/auth/guest", headers=auth).status_code == 409
    assert client.get("/api/auth/me", headers=auth).status_code == 200


def test_guests_cannot_make_connector_keys(client, guest):
    r = client.post("/api/account/keys", json={"name": "Claude"}, headers=guest)
    assert r.status_code == 403


def test_old_guests_go_and_nobody_else_does(client, auth, guest):
    study_one(client, auth)
    study_one(client, guest)
    client.post("/api/auth/guest")  # a new one, who stays
    with Session(db._engine) as session:
        assert delete_old_guests(session) == 0
        for user in session.exec(select(User)).all()[:2]:  # the account, and the first guest
            user.created_at = utcnow() - timedelta(days=3)
            session.add(user)
        session.commit()
        assert delete_old_guests(session) == 1
        left = session.exec(select(User)).all()
        assert [u.guest for u in left] == [False, True]
        owner = left[0].id
        assert {d.owner_id for d in session.exec(select(Deck)).all()} == {owner}
        assert {r.user_id for r in session.exec(select(ReviewLog)).all()} == {owner}
        decks = {d.id for d in session.exec(select(Deck)).all()}
        assert {c.deck_id for c in session.exec(select(Card)).all()} == decks
        assert session.exec(select(ExamAttempt)).all() == []


def test_guests_do_not_use_up_accounts(client, public):  # noqa: F811
    public(signups_open=True, max_accounts=1)
    assert client.post("/api/auth/guest").status_code == 201
    assert sign_up(client) == 201
    assert sign_up(client, "two-example") == 403


def test_a_guest_cannot_squeeze_past_a_full_server(client, public):  # noqa: F811
    register_and_login(client)
    public(signups_open=True, max_accounts=1)
    token = client.post("/api/auth/guest").json()["access_token"]
    r = client.post("/api/auth/keep", json=NEW, headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403


def test_guests_are_limited(client, public):  # noqa: F811
    public(signups_open=True, max_guests=2)
    assert [client.post("/api/auth/guest").status_code for _ in range(3)] == [201, 201, 503]


def test_one_address_cannot_make_guests_all_day(client, public):  # noqa: F811
    public(signups_open=True)
    tries = [client.post("/api/auth/guest").status_code for _ in range(11)]
    assert tries == [201] * 10 + [429]


@pytest.mark.parametrize("settings", [{}, {"signup_code": "a-long-invite-code"}])
def test_no_guests_where_strangers_cannot_sign_up(client, public, settings):  # noqa: F811
    public(**settings)
    assert client.post("/api/auth/guest").status_code == 403


def test_a_guest_may_have_fewer_cards(client, public):  # noqa: F811
    public(signups_open=True, max_cards_guest=10)
    assert get_settings().max_cards_guest == 10
    token = client.post("/api/auth/guest").json()["access_token"]
    r = client.post("/api/library/docker", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403
