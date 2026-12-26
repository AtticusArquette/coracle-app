"""The Hidden Booty: a library deck that needs a key."""

import pytest
from pydantic import ValidationError
from sqlmodel import Session, select

from app import db
from app.config import get_settings
from app.models import Deck
from app.routers.library import BOOTY, OLD_NAMES
from app.starter import load_library
from tests.conftest import register_and_login

# The public copy of the code comes without the treasure.
pytestmark = pytest.mark.skipif(BOOTY not in load_library(), reason="no Hidden Booty here")

KEY = "pieces-of-eight-please"


@pytest.fixture
def server(client, monkeypatch):
    def configure(**settings):
        for name, value in {"EDITION": "personal", **settings}.items():
            monkeypatch.setenv(name, value)
        get_settings.cache_clear()

    yield configure
    get_settings.cache_clear()


def shown(client, who):
    rows = client.get("/api/library", headers=who).json()
    return next((d for d in rows if d["slug"] == BOOTY), None)


def exam_status(client, who):
    listed = any(e["slug"] == BOOTY for e in client.get("/api/exams", headers=who).json())
    return listed, client.get(f"/api/exams/{BOOTY}", headers=who).status_code


def unlock(client, who, key):
    return client.post(f"/api/library/{BOOTY}", json={"key": key}, headers=who).status_code


def test_open_at_home(client, auth, server):
    server()
    assert not shown(client, auth)["locked"]
    assert client.post(f"/api/library/{BOOTY}", headers=auth).status_code == 200


def test_the_key_opens_it_for_you_alone(client, auth, server):
    server(BOOTY_KEY=KEY, PUBLIC="true")
    chest = shown(client, auth)
    assert chest["locked"] and "treasure map" in chest["description"]
    assert exam_status(client, auth) == (False, 404)
    assert client.post(f"/api/library/{BOOTY}", headers=auth).status_code == 403
    assert unlock(client, auth, "wrong") == 403
    assert unlock(client, auth, KEY) == 200
    assert not shown(client, auth)["locked"]
    assert exam_status(client, auth) == (True, 200)
    assert client.post(f"/api/library/{BOOTY}", headers=auth).status_code == 200  # Update

    server(BOOTY_KEY=KEY, PUBLIC="false")  # sign-ups are closed on a public server
    other = register_and_login(client, "bo-example")
    assert shown(client, other)["locked"]


def test_a_public_server_without_a_key_shows_nothing(client, auth, server):
    server(PUBLIC="true")
    assert shown(client, auth) is None
    assert exam_status(client, auth) == (False, 404)
    assert unlock(client, auth, "") == 403


def test_the_key_cannot_be_guessed_at_speed(client, auth, server):
    server(BOOTY_KEY=KEY)
    assert [unlock(client, auth, str(i)) for i in range(11)] == [403] * 10 + [429]
    assert unlock(client, auth, KEY) == 429


def test_a_short_key_stops_the_server_starting(server):
    server(BOOTY_KEY="arrr", PUBLIC="true")
    with pytest.raises(ValidationError, match="BOOTY_KEY"):
        get_settings()


@pytest.mark.parametrize("name", [OLD_NAMES[BOOTY], "My own name"])
def test_update_renames_the_old_deck_but_not_your_own_name(client, auth, server, name):
    server()
    client.post(f"/api/library/{BOOTY}", headers=auth)
    with Session(db._engine) as session:
        deck = session.exec(select(Deck)).one()
        deck.name = name
        session.add(deck)
        session.commit()
    client.post(f"/api/library/{BOOTY}", headers=auth)
    now = client.get("/api/decks", headers=auth).json()[0]["name"]
    assert now == ("Hidden Booty" if name == OLD_NAMES[BOOTY] else name)
