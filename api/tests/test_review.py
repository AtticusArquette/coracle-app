"""Studying through the API: the queue, grading, undo, the daily limit, and statistics."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from prometheus_client import REGISTRY
from sqlmodel import Session, select

from app import db, study
from app.models import Card, User
from tests.conftest import register_and_login


@pytest.fixture
def clock(monkeypatch):
    """A clock the test can move: clock.now += timedelta(days=1)."""

    class Clock:
        now = datetime(2027, 1, 4, 9, 0, tzinfo=UTC)

    monkeypatch.setattr(study, "utcnow", lambda: Clock.now)
    return Clock


def make_deck(client: TestClient, auth: dict[str, str], cards: int = 3, name: str = "CKA") -> int:
    deck_id = client.post("/api/decks", json={"name": name}, headers=auth).json()["id"]
    body = [{"front": f"{name} Q{i}", "back": f"A{i}", "tag": f"t{i % 2}"} for i in range(cards)]
    assert (
        client.post(f"/api/decks/{deck_id}/cards/bulk", json=body, headers=auth).status_code == 201
    )
    return int(deck_id)


def queue(client, auth, **params):
    r = client.get("/api/review/queue", params=params, headers=auth)
    assert r.status_code == 200, r.text
    return r.json()


def grade(client, auth, card_id, value):
    r = client.post(
        f"/api/review/cards/{card_id}", json={"grade": value, "duration_ms": 6000}, headers=auth
    )
    assert r.status_code == 200, r.text
    return r.json()


def test_a_graded_card_leaves_the_queue_and_returns_when_due(client, auth, clock):
    make_deck(client, auth, cards=1)
    card = queue(client, auth)["cards"][0]
    assert card["state"] == "new" and card["deck_name"] == "CKA"
    # The commercial edition's free plan uses SM-2: first gap one day.
    assert card["previews"]["3"] == 24 * 60
    grade(client, auth, card["id"], 3)
    assert queue(client, auth)["cards"] == []
    clock.now += timedelta(days=1)
    assert [c["id"] for c in queue(client, auth)["cards"]] == [card["id"]]


def test_reviews_are_due_from_the_start_of_the_day_not_the_exact_time(client, auth, clock):
    make_deck(client, auth, cards=1)
    clock.now = datetime(2027, 1, 4, 22, 0, tzinfo=UTC)  # studied late in the evening
    grade(client, auth, queue(client, auth)["cards"][0]["id"], 3)
    clock.now = datetime(2027, 1, 5, 7, 0, tzinfo=UTC)  # next morning: already there
    assert queue(client, auth)["counts"]["due"] == 1


def test_a_forgotten_card_comes_back_in_the_same_session(client, auth, clock):
    make_deck(client, auth, cards=2)
    first = queue(client, auth)["cards"][0]["id"]
    grade(client, auth, first, 1)
    ids = [c["id"] for c in queue(client, auth)["cards"]]
    assert ids[-1] == first and len(ids) == 2  # after the other card, not before it


def test_new_cards_are_limited_per_day_and_take_turns_between_decks(client, auth, clock):
    make_deck(client, auth, 10, "A")
    make_deck(client, auth, 10, "B")
    client.patch("/api/account/settings", json={"new_per_day": 4}, headers=auth)
    cards = queue(client, auth)["cards"]
    assert [c["deck_name"] for c in cards] == ["A", "B", "A", "B"]
    for card in cards:
        grade(client, auth, card["id"], 4)
    done = queue(client, auth)
    assert done["cards"] == []
    # The app uses this to say "you've reached your limit" rather than "nothing left".
    assert (done["counts"]["new"], done["counts"]["held_back"]) == (0, 16)
    assert client.get("/api/review/stats", headers=auth).json()["held_back"] == 16
    client.patch("/api/account/settings", json={"new_per_day": 6}, headers=auth)
    assert len(queue(client, auth)["cards"]) == 2  # raising it gives more the same day
    client.patch("/api/account/settings", json={"new_per_day": 4}, headers=auth)
    clock.now += timedelta(days=1)
    counts = queue(client, auth)["counts"]
    assert counts == {"learning": 0, "due": 4, "new": 4, "held_back": 12}


def test_decks_keep_taking_turns_when_the_queue_is_asked_for_after_every_card(client, auth, clock):
    # How the web app really works. An earlier version gave twenty cards from the first deck.
    for name in ("A", "B", "C"):
        make_deck(client, auth, 10, name)
    order = ""
    for _ in range(7):
        card = queue(client, auth, limit=1)["cards"][0]
        order += card["deck_name"]
        grade(client, auth, card["id"], 4)
    assert order == "ABCABCA"


def test_queue_can_be_narrowed_to_a_deck_and_tag(client, auth, clock):
    a = make_deck(client, auth, 4, "A")
    make_deck(client, auth, 4, "B")
    cards = queue(client, auth, deck_id=a, tag="t1")["cards"]
    assert {c["front"] for c in cards} == {"A Q1", "A Q3"}


def test_suspended_cards_stay_out(client, auth, clock):
    deck_id = make_deck(client, auth, 2)
    card_id = queue(client, auth)["cards"][0]["id"]
    client.patch(f"/api/decks/{deck_id}/cards/{card_id}", json={"suspended": True}, headers=auth)
    assert card_id not in [c["id"] for c in queue(client, auth)["cards"]]


def test_undo_puts_everything_back(client, auth, clock):
    make_deck(client, auth, 1)
    card_id = queue(client, auth)["cards"][0]["id"]
    grade(client, auth, card_id, 3)
    clock.now += timedelta(days=1)

    def row():
        with Session(db._engine) as s:
            return s.exec(select(Card)).one().model_dump()

    before = row()
    grade(client, auth, card_id, 1)
    assert row() != before
    assert client.post("/api/review/undo", headers=auth).status_code == 200
    assert row() == before
    assert client.get("/api/review/stats", headers=auth).json()["reviewed_today"] == 0
    assert client.post("/api/review/undo", headers=auth).status_code == 200  # yesterday's
    assert client.post("/api/review/undo", headers=auth).status_code == 409  # nothing left


def test_you_cannot_grade_someone_elses_card(client, auth, clock):
    make_deck(client, auth, 1)
    card_id = queue(client, auth)["cards"][0]["id"]
    other = register_and_login(client, "raj-example")
    r = client.post(f"/api/review/cards/{card_id}", json={"grade": 3}, headers=other)
    assert r.status_code == 404
    assert queue(client, other)["cards"] == []


@pytest.mark.parametrize("bad", [0, 5, "good"])
def test_grades_outside_one_to_four_are_refused(client, auth, bad):
    make_deck(client, auth, 1)
    card_id = queue(client, auth)["cards"][0]["id"]
    r = client.post(f"/api/review/cards/{card_id}", json={"grade": bad}, headers=auth)
    assert r.status_code == 422


def test_streak_survives_until_a_whole_day_is_missed(client, auth, clock):
    make_deck(client, auth, 20)

    def streak():
        return client.get("/api/review/stats", headers=auth).json()["streak_days"]

    for _ in range(3):
        grade(client, auth, queue(client, auth)["cards"][0]["id"], 3)
        clock.now += timedelta(days=1)
    assert streak() == 3  # not studied yet today: still alive
    clock.now += timedelta(days=1)
    assert streak() == 0


def test_a_session_past_midnight_counts_as_one_day():
    user = User(email="a@b.c", password_hash="", timezone="Europe/London")
    late = datetime(2027, 1, 4, 23, 50, tzinfo=UTC)
    assert study.study_date(user, late) == study.study_date(user, late + timedelta(hours=2))
    # In British Summer Time, 03:30 UTC is 04:30 on the wall: already the new day.
    summer = datetime(2027, 7, 5, 3, 30, tzinfo=UTC)
    assert study.study_date(user, summer).day == 5


def test_deleting_a_deck_keeps_your_review_history(client, auth, clock):
    deck_id = make_deck(client, auth, 1)
    grade(client, auth, queue(client, auth)["cards"][0]["id"], 3)
    assert client.delete(f"/api/decks/{deck_id}", headers=auth).status_code == 204
    stats = client.get("/api/review/stats", headers=auth).json()
    assert (stats["total_reviews"], stats["streak_days"]) == (1, 1)
    assert client.post("/api/review/undo", headers=auth).status_code == 409


def test_grades_are_counted_for_prometheus(client, auth, clock):
    make_deck(client, auth, 1)

    def total():
        return REGISTRY.get_sample_value("coracle_reviews_total", {"grade": "good"}) or 0

    before = total()
    grade(client, auth, queue(client, auth)["cards"][0]["id"], 3)
    assert total() == before + 1
    assert "coracle_cards_due 0.0" in client.get("/metrics").text


def test_practice_can_be_typed_cards_only_and_leaves_no_trace(client, auth, clock):
    deck_id = make_deck(client, auth, 3)
    typed = {
        "front": "List pods",
        "back": "x",
        "answers": "kubectl get pods",
        "check_mode": "match",
    }
    client.post(f"/api/decks/{deck_id}/cards", json=typed, headers=auth)
    everything = client.get("/api/review/practice", headers=auth).json()
    only_typed = client.get("/api/review/practice?typed=true", headers=auth).json()
    assert len(everything) == 4 and [c["front"] for c in only_typed] == ["List pods"]
    assert client.get("/api/review/stats", headers=auth).json()["total_reviews"] == 0
