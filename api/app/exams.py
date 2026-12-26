"""Master exams: one for each library deck, covering all three of its levels.

A paper is the deck's multiple-choice questions (app/library/exams/<slug>.md) plus a few typed
tasks picked from the deck. A deck without such a file (the locked one) gets a paper of its
own questions that you mark yourself.

The questions file looks like this. The options are shuffled every time.

    ? 2 | CKA: Troubleshooting | The question
    * the right option
    - a wrong option
    > why
"""

import hashlib
import random
from dataclasses import dataclass, field
from functools import lru_cache

from fastapi import HTTPException, status

from app.models import ExamAnswers, ExamMark, ExamOption, ExamQuestion, ExamResult
from app.starter import LIBRARY, StarterDeck

PASS_PERCENT = 75
TYPED = 6  # at most this many typed tasks on a paper
SELF_MARKED = {1: 3, 2: 5, 3: 4}  # a self-marked paper: how many from each level
SECONDS_EACH = 90


def _id(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()[:12]


@dataclass
class Choice:
    level: int
    objective: str
    prompt: str
    options: list[str] = field(default_factory=list)  # the first is the right one
    why: str = ""


@lru_cache
def load_choices(slug: str) -> dict[str, Choice]:
    path = LIBRARY / "exams" / f"{slug}.md"
    if not path.exists():
        return {}
    questions: list[Choice] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        mark, text = line[:2], line[2:].strip()
        if mark == "? ":
            level, objective, prompt = (part.strip() for part in text.split("|", 2))
            questions.append(Choice(int(level), objective, prompt))
        elif mark == "* ":
            questions[-1].options.insert(0, text)
        elif mark == "- ":
            questions[-1].options.append(text)
        elif mark == "> ":
            questions[-1].why = text
    return {_id(q.prompt): q for q in questions}


def _cards(deck: StarterDeck) -> dict[str, dict[str, str]]:
    return {_id(c["front"]): c for c in deck.cards}


def _typed_count(deck: StarterDeck) -> int:
    return min(TYPED, sum(bool(c["check_mode"]) for c in deck.cards))


def size(deck: StarterDeck) -> int:
    choices = load_choices(deck.slug)
    return len(choices) + _typed_count(deck) if choices else sum(SELF_MARKED.values())


def minutes(deck: StarterDeck) -> int:
    return round(size(deck) * SECONDS_EACH / 60)


def make_paper(deck: StarterDeck) -> list[ExamQuestion]:
    rng = random.SystemRandom()
    cards = _cards(deck)
    paper: list[ExamQuestion] = []
    for key, q in load_choices(deck.slug).items():
        options = [ExamOption(id=_id(text), text=text) for text in q.options]
        rng.shuffle(options)
        paper.append(
            ExamQuestion(
                id=key,
                kind="choice",
                level=q.level,
                objective=q.objective,
                prompt=q.prompt,
                options=options,
            )
        )
    if paper:
        typed = [key for key, c in cards.items() if c["check_mode"]]
        picked = rng.sample(typed, _typed_count(deck))
    else:
        picked = [
            key
            for level, count in SELF_MARKED.items()
            for key in rng.sample([k for k, c in cards.items() if c["level"] == str(level)], count)
        ]
    for key in picked:
        c = cards[key]
        paper.append(
            ExamQuestion(
                id=key,
                kind="typed" if c["check_mode"] else "self",
                level=int(c["level"]),
                objective=c["objective"],
                prompt=c["front"],
                answers=c["answers"],
                check_mode=c["check_mode"],
                back=c["back"],
            )
        )
    rng.shuffle(paper)
    # Easier levels first, as you would meet them. sort() keeps the shuffled order within a level.
    paper.sort(key=lambda q: q.level)
    return paper


def mark(deck: StarterDeck, sent: ExamAnswers) -> ExamResult:
    choices, cards = load_choices(deck.slug), _cards(deck)
    asked = sent.answers
    # Every multiple-choice question is always on the paper, and the total is fixed, so leaving
    # a hard question out can't improve the score.
    if len(asked) != size(deck) or not set(choices) <= set(asked) <= set(choices) | set(cards):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "That isn't a whole paper")
    marks: list[ExamMark] = []
    for key, answer in asked.items():
        if q := choices.get(key):
            by_id = {_id(text): text for text in q.options}
            marks.append(
                ExamMark(
                    id=key,
                    level=q.level,
                    objective=q.objective,
                    prompt=q.prompt,
                    right=answer == _id(q.options[0]),
                    chosen=by_id.get(answer, ""),
                    correct=q.options[0],
                    why=q.why,
                )
            )
        else:
            c = cards[key]
            marks.append(
                ExamMark(
                    id=key,
                    level=int(c["level"]),
                    objective=c["objective"],
                    prompt=c["front"],
                    right=answer == "right",
                    chosen="",
                    correct=f"`{c['answers'].splitlines()[0]}`" if c["answers"] else "",
                    why=c["back"],
                )
            )
    marks.sort(key=lambda m: m.level)
    by_level: dict[str, list[int]] = {}
    for m in marks:
        row = by_level.setdefault(str(m.level), [0, 0])
        row[0] += m.right
        row[1] += 1
    right = sum(m.right for m in marks)
    percent = right * 100 // len(marks)
    return ExamResult(
        right=right,
        total=len(marks),
        percent=percent,
        passed=percent >= PASS_PERCENT,
        by_level=by_level,
        marks=marks,
    )
