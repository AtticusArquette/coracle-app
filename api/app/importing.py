"""Reading cards from Markdown, CSV and Anki text files, writing them back, and merging.

The Markdown format is the one the library decks use:

    ## Section                      -> the tag
    **Question?** The answer.       -> a card; the answer runs until the next card
    run$ grep -c ERROR app.log      -> typed card, checked by running it in Bash
    $ kubectl get pods -A           -> typed card, checked by comparing the text
    level: 2, CKA: Troubleshooting  -> its level (1 to 3), and the exam objective it belongs to
"""

import csv
import hashlib
import html
import io
import re
from collections.abc import Iterable

from pydantic import ValidationError
from sqlmodel import Session, col, select

from app.models import Card, CardCreate, Deck, ImportResult, User
from app.plans import check_can_add_cards

# ---------- Markdown ----------

_BOLD = re.compile(r"\s*\*\*(.+?)\*\*(?=\s|\*\*|$)", re.S)
_ESCAPE = re.compile(r"\\([!-/:-@\[-`{-~])")  # a backslash before punctuation
_CODE = re.compile(r"(```.*?```|`[^`\n]+`)", re.S)


def _unescape(text: str) -> str:
    """Turn exported Markdown's \\_ and \\> back into _ and >, but leave code alone."""
    parts = _CODE.split(text)  # odd positions are the code spans
    return "".join(p if i % 2 else _ESCAPE.sub(r"\1", p) for i, p in enumerate(parts))


def _split_question(line: str) -> tuple[str, str]:
    """'**What is** **x?** Answer' -> ('What is x?', 'Answer')."""
    parts: list[str] = []
    pos = 0
    while match := _BOLD.match(line, pos):
        gap = " " if parts and match.group(0)[0].isspace() else ""
        parts.append(gap + match.group(1))
        pos = match.end()
    return "".join(parts).strip(), line[pos:].strip()


def parse_markdown(text: str) -> list[dict[str, str]]:
    cards: list[dict[str, str]] = []
    tag, fenced = "", False
    current: dict[str, str] | None = None
    for line in text.splitlines():
        if line.startswith("```"):
            fenced = not fenced
        elif not fenced:
            if heading := re.match(r"#{1,6}\s+(.+)", line):
                tag, current = _unescape(heading.group(1)).strip(), None
                continue
            if line.startswith("**"):
                front, back = _split_question(line)
                current = {"front": front, "back": back, "tag": tag, "answers": "", "mode": ""}
                current |= {"level": "0", "objective": ""}
                cards.append(current)
                continue
            if current and (typed := re.match(r"(run)?\$ (.+)", line)):
                current["mode"] = "run" if typed.group(1) else "match"
                current["answers"] += typed.group(2).strip() + "\n"
                continue
            if current and (graded := re.match(r"level: ([1-3])(?:, (.+))?$", line)):
                current["level"], current["objective"] = graded.group(1), graded.group(2) or ""
                continue
        if current is not None:
            current["back"] += "\n" + line.rstrip()
    for c in cards:
        if c["answers"] and not c["back"].strip():  # the command says it all
            c["back"] = f"`{c['answers'].splitlines()[0]}`"
    return [
        {
            "front": _unescape(c["front"]),
            "back": re.sub(r"\n{3,}", "\n\n", _unescape(c["back"])).strip(),
            "tag": c["tag"],
            "answers": c["answers"].strip(),
            "check_mode": c["mode"],
            "level": c["level"],
            "objective": c["objective"],
        }
        for c in cards
    ]


# ---------- CSV and Anki's tab-separated text ----------

FIELDS = ["front", "back", "tag", "answers", "check_mode", "level", "objective"]


def _strip_html(value: str) -> str:
    value = re.sub(r"<br\s*/?>|</div>|</p>", "\n", value, flags=re.I)
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()


def parse_table(text: str, delimiter: str) -> list[dict[str, str]]:
    lines = text.lstrip("\ufeff").splitlines(keepends=True)
    # Anki's exports start with settings such as "#separator:tab" and "#html:true".
    settings: dict[str, str] = {}
    while lines and (setting := re.match(r"#([a-z ]+):(.*)", lines[0])):
        settings[setting.group(1)] = setting.group(2).strip()
        lines.pop(0)
    rows = [r for r in csv.reader(io.StringIO("".join(lines)), delimiter=delimiter) if any(r)]
    if not rows:
        return []
    header = [cell.strip().lower() for cell in rows[0]]
    if "front" in header and "back" in header:
        rows = rows[1:]
    else:
        header = ["front", "back", "tag"]
        if (tags_at := settings.get("tags column", "")).isdigit():
            header = ["front", "back", *[""] * (int(tags_at) - 3), "tag"]
    cards = []
    for row in rows:
        card = {name: cell for name, cell in zip(header, row, strict=False) if name in FIELDS}
        if settings.get("html") == "true":
            card = {k: _strip_html(v) for k, v in card.items()}
        cards.append(card)
    return cards


def parse(fmt: str, text: str) -> list[dict[str, str]]:
    if fmt == "md":
        return parse_markdown(text)
    return parse_table(text, "\t" if fmt == "tsv" else ",")


# ---------- export ----------


def export(cards: Iterable[Card], fmt: str) -> str:
    if fmt == "md":
        return _export_markdown(cards)
    out = io.StringIO()
    if fmt == "tsv":  # Anki reads these settings when you import the file
        out.write("#separator:tab\n#html:false\n#tags column:3\n")
        writer = csv.writer(out, delimiter="\t", lineterminator="\n")
        writer.writerows([c.front, c.back, c.tag.replace(" ", "-")] for c in cards)
    else:
        writer = csv.writer(out, lineterminator="\n")
        writer.writerow(FIELDS)
        writer.writerows([getattr(c, name) for name in FIELDS] for c in cards)
    return out.getvalue()


def _escape(text: str) -> str:
    """The reverse of _unescape: protect backslashes and asterisks outside code."""
    parts = _CODE.split(text)
    return "".join(p if i % 2 else re.sub(r"([\\*])", r"\\\1", p) for i, p in enumerate(parts))


def _export_markdown(cards: Iterable[Card]) -> str:
    out: list[str] = []
    tag = ""
    for card in cards:
        if card.tag != tag:
            tag = card.tag
            out.append(f"## {tag}\n")
        front = " ".join(_escape(card.front).split())
        out.append(f"**{front}** {_escape(card.back)}")
        prompt = "run$" if card.check_mode == "run" else "$"
        out += [f"{prompt} {a}" for a in card.answers.splitlines()]
        if card.level:
            out.append(f"level: {card.level}" + (f", {card.objective}" if card.objective else ""))
        out.append("")
    return "\n".join(out)


# ---------- merging into a deck ----------


def _sha(*parts: str) -> str:
    # The separator stops ("ab", "c") and ("a", "bc") hashing the same.
    return hashlib.sha256("\x1f".join(parts).encode()).hexdigest()


def source_key(front: str) -> str:
    return _sha(" ".join(front.lower().split()))


def content_hash(card: Card | CardCreate) -> str:
    parts = [card.back, card.tag, card.answers, card.check_mode]
    if card.level:
        # Only when there is one: cards imported before levels existed must still give the hash
        # that was stored then, or every one of them would look as if you had edited it.
        parts += [str(card.level), card.objective]
    return _sha(*parts)


def merge_cards(
    session: Session, user: User, deck: Deck, rows: list[dict[str, str]]
) -> ImportResult:
    """Add new cards and update changed ones. Safe to run again and again.

    A card is recognised by its question. Review history always survives an update, and a card
    you have edited since the last import is left as you wrote it.
    """
    result = ImportResult()
    assert deck.id is not None  # noqa: S101
    existing = {
        source_key(c.front) if not c.source_key else c.source_key: c
        for c in session.exec(select(Card).where(col(Card.deck_id) == deck.id)).all()
    }
    fresh: list[Card] = []
    for number, row in enumerate(rows, start=1):
        try:
            incoming = CardCreate.model_validate(row)
        except ValidationError as err:
            problem = err.errors()[0]
            result.problems.append(f"Card {number}: {problem['loc'][0]}: {problem['msg']}")
            continue
        key, digest = source_key(incoming.front), content_hash(incoming)
        card = existing.get(key)
        if card is None:
            card = Card(
                deck_id=deck.id, **incoming.model_dump(), source_key=key, source_hash=digest
            )
            existing[key] = card  # so a question repeated in the file isn't added twice
            fresh.append(card)
            result.added += 1
        elif digest in (card.source_hash, content_hash(card)):
            result.unchanged += 1
        elif card.source_hash and content_hash(card) == card.source_hash:
            card.sqlmodel_update(incoming.model_dump(exclude={"front"}))
            card.source_hash = digest
            session.add(card)
            result.updated += 1
        else:
            if not card.level and incoming.level:
                # Your wording stays. The level is only a label, so it can be filled in.
                card.level, card.objective = incoming.level, incoming.objective
                session.add(card)
            result.kept_yours += 1
    if fresh:
        check_can_add_cards(session, user, deck, adding=len(fresh))
    session.add_all(fresh)
    session.commit()
    return result
