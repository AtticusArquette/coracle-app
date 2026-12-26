"""Reading and writing cards, and merging a file into a deck without losing anything."""

import pytest

from app.importing import export, parse
from app.models import Card

MD = r"""# Title

Ignored: not under a card.

## Linux

**What does** **2\>&1** **do?** Sends stderr to stdout: a\_file, `keep\_this`.

Second paragraph.

**Count the errors** Use grep.
run$ grep -c ERROR app.log
run$ grep ERROR app.log | wc -l

## Kubernetes

**List pods everywhere**
$ kubectl get pods -A
```bash
# a comment, not a heading
```
"""


def test_markdown_format():
    first, second, third = parse("md", MD)
    assert first["front"] == "What does 2>&1 do?"
    assert first["back"].startswith(r"Sends stderr to stdout: a_file, `keep\_this`.")
    assert first["back"].endswith("Second paragraph.")
    assert (first["tag"], first["check_mode"]) == ("Linux", "")
    assert second["answers"].splitlines() == [
        "grep -c ERROR app.log",
        "grep ERROR app.log | wc -l",
    ]
    assert (second["check_mode"], third["check_mode"]) == ("run", "match")
    assert third["tag"] == "Kubernetes" and "# a comment" in third["back"]


def test_csv_with_and_without_a_header():
    with_header = parse("csv", 'back,front\n"a, b",Q\n')
    assert with_header == [{"back": "a, b", "front": "Q"}]
    assert parse("csv", "Q,A,net\n") == [{"front": "Q", "back": "A", "tag": "net"}]


def test_anki_export_with_html():
    text = "#separator:tab\n#html:true\n#tags column:3\nQ&amp;A<br>two\t<b>bold</b>\tccna\n"
    assert parse("tsv", text) == [{"front": "Q&A\ntwo", "back": "bold", "tag": "ccna"}]


@pytest.mark.parametrize("fmt", ["csv", "md"])
def test_export_then_import_gives_the_same_cards(fmt):
    card = {
        "front": "What does *.log match?",
        "back": "Every file ending `.log`.\n\nUse \\ to escape **it**.",
        "tag": "Globs",
        "answers": "ls *.log\nls ./*.log",
        "check_mode": "run",
        "level": "2",
        "objective": "LPIC-1 103.1: Work on the command line",
    }
    assert parse(fmt, export([Card(deck_id=1, **card)], fmt)) == [card]


def load(client, auth, deck_id, text):
    r = client.post(
        f"/api/decks/{deck_id}/import", json={"format": "md", "text": text}, headers=auth
    )
    assert r.status_code == 200, r.text
    return {k: v for k, v in r.json().items() if v}


def test_importing_again_updates_but_never_overwrites_your_edits(client, pro):
    deck_id = client.post("/api/decks", json={"name": "D"}, headers=pro).json()["id"]
    assert load(client, pro, deck_id, "**A?** one\n\n**B?** two") == {"added": 2}
    assert load(client, pro, deck_id, "**A?** one\n\n**B?** two") == {"unchanged": 2}

    a, b = client.get(f"/api/decks/{deck_id}/cards", headers=pro).json()
    client.post(f"/api/review/cards/{a['id']}", json={"grade": 4}, headers=pro)
    client.patch(f"/api/decks/{deck_id}/cards/{b['id']}", json={"back": "mine"}, headers=pro)

    changed = "**A?** one, better\n\n**B?** two, better\n\n**C?** three"
    assert load(client, pro, deck_id, changed) == {"added": 1, "updated": 1, "kept_yours": 1}
    a2, b2, _ = client.get(f"/api/decks/{deck_id}/cards", headers=pro).json()
    assert (a2["back"], a2["state"]) == ("one, better", "review")  # progress kept
    assert b2["back"] == "mine"


def test_a_bad_row_is_reported_and_the_rest_go_in(client, pro):
    deck_id = client.post("/api/decks", json={"name": "D"}, headers=pro).json()["id"]
    result = load(client, pro, deck_id, "**No answer?**\n\n**Fine?** yes")
    assert result["added"] == 1 and result["problems"][0].startswith("Card 1: back")
