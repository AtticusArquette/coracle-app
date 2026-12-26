"""Master exams: the question files, papers, and marking."""

import pytest

from app import exams
from app.exams import _id, load_choices
from app.starter import load_library
from tests.conftest import register_and_login

DECKS = load_library().values()
WITH_QUESTIONS = [d for d in DECKS if load_choices(d.slug)]


@pytest.mark.parametrize("deck", WITH_QUESTIONS, ids=lambda d: d.slug)
def test_the_question_file_is_sound(deck):
    questions = load_choices(deck.slug).values()
    assert len(questions) >= 12
    assert {q.level for q in questions} == {1, 2, 3}
    for q in questions:
        assert len(q.options) == len(set(q.options)) == 4, q.prompt
        assert q.why and q.objective


def test_the_right_option_does_not_give_itself_away_by_length():
    questions = [q for d in WITH_QUESTIONS for q in load_choices(d.slug).values()]
    longest = sum(len(q.options[0]) > max(map(len, q.options[1:])) for q in questions)
    assert longest / len(questions) < 0.35


def answers(paper, right=True):
    """What a person who knows everything (or nothing) would send."""
    sent = {}
    for q in paper["paper"]:
        if q["kind"] == "choice":
            best = _id(load_choices(paper["slug"])[q["id"]].options[0])
            other = next(o["id"] for o in q["options"] if o["id"] != best)
            sent[q["id"]] = best if right else other
        else:
            sent[q["id"]] = "right" if right else "wrong"
    return {"answers": sent, "seconds": 600}


@pytest.mark.parametrize("deck", DECKS, ids=lambda d: d.slug)
def test_every_exam_can_be_passed_and_failed(client, pro, deck):
    url = f"/api/exams/{deck.slug}"
    paper = client.get(url, headers=pro).json()
    assert len(paper["paper"]) == paper["questions"] == exams.size(deck) >= 12
    levels = [q["level"] for q in paper["paper"]]
    assert levels == sorted(levels)
    failed = client.post(url, json=answers(paper, right=False), headers=pro).json()
    assert (failed["percent"], failed["passed"]) == (0, False)
    passed = client.post(url, json=answers(paper), headers=pro).json()
    assert (passed["percent"], passed["passed"]) == (100, True)
    assert all(m["why"] for m in passed["marks"])
    row = next(e for e in client.get("/api/exams", headers=pro).json() if e["slug"] == deck.slug)
    assert (row["attempts"], row["best_percent"], row["passed"]) == (2, 100, True)


def test_a_paper_does_not_say_which_option_is_right(client, pro):
    text = client.get("/api/exams/docker", headers=pro).text
    for question in load_choices("docker").values():
        assert question.why not in text


def test_part_of_a_paper_is_refused(client, pro):
    paper = client.get("/api/exams/go", headers=pro).json()
    sent = answers(paper)
    hard = next(q["id"] for q in paper["paper"] if q["kind"] == "choice")
    del sent["answers"][hard]
    assert client.post("/api/exams/go", json=sent, headers=pro).status_code == 422
    sent["answers"]["made-up"] = "right"
    assert client.post("/api/exams/go", json=sent, headers=pro).status_code == 422


def test_results_are_your_own_and_go_with_your_account(client, pro):
    paper = client.get("/api/exams/go", headers=pro).json()
    client.post("/api/exams/go", json=answers(paper), headers=pro)
    other = register_and_login(client, "bo-example")
    assert not any(e["attempts"] for e in client.get("/api/exams", headers=other).json())
    assert len(client.get("/api/account/export", headers=pro).json()["exams"]) == 1
    body = {"password": "correct horse battery"}
    assert client.post("/api/account/delete", json=body, headers=pro).status_code == 204


def test_unknown_or_hidden_exam(client, pro, monkeypatch):
    assert client.get("/api/exams/nope", headers=pro).status_code == 404
    from app.config import get_settings

    monkeypatch.setenv("LIBRARY_HIDDEN", "infra-ascent")
    get_settings.cache_clear()
    assert client.get("/api/exams/infra-ascent", headers=pro).status_code == 404
    slugs = [e["slug"] for e in client.get("/api/exams", headers=pro).json()]
    assert "infra-ascent" not in slugs and "go" in slugs
    get_settings.cache_clear()


def test_display_name(client, auth):
    r = client.patch("/api/account/settings", json={"name": "Nepenthe"}, headers=auth)
    assert r.json()["name"] == "Nepenthe"
    long = client.patch("/api/account/settings", json={"name": "x" * 41}, headers=auth)
    assert long.status_code == 422


def test_progress_counts_cards_you_have_learned(client, pro):
    def go():
        rows = client.get("/api/exams", headers=pro).json()
        return next(e for e in rows if e["slug"] == "go")

    assert (go()["learned"], go()["cards"]) == (0, len(load_library()["go"].cards))
    deck = client.post("/api/library/go", headers=pro).json()["deck_id"]
    card = client.get(f"/api/review/queue?deck_id={deck}", headers=pro).json()["cards"][0]
    client.post(f"/api/review/cards/{card['id']}", json={"grade": 4}, headers=pro)
    assert go()["learned"] == 1
