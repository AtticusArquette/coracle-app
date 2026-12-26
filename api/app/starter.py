"""The library: ready-made decks that ship with the app, as Markdown in app/library/.

Each file starts with `# Name`, a `> description` line, a `group:` line and a `levels:` line (what
its three levels are called), then cards in the format importing.py reads. Add a file and it
appears in the app.
"""

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.importing import parse_markdown

LIBRARY = Path(__file__).parent / "library"


@dataclass(frozen=True)
class StarterDeck:
    slug: str
    name: str
    description: str
    group: str
    levels: list[str]  # what levels 1 to 3 are called, such as the exams they follow
    cards: list[dict[str, str]]


@lru_cache
def load_library() -> dict[str, StarterDeck]:
    decks = {}
    for path in sorted(LIBRARY.glob("*.md")):  # files are named 10-bash.md, 20-python.md...
        slug = path.stem.split("-", 1)[1]
        head, _, body = path.read_text(encoding="utf-8").partition("\n## ")

        def field(pattern: str, text: str = head) -> str:
            match = re.search(pattern, text, re.M)
            return match.group(1).strip() if match else ""

        decks[slug] = StarterDeck(
            slug=slug,
            name=field(r"^# (.+)$"),
            description=field(r"^> (.+)$"),
            group=field(r"^group: (.+)$"),
            levels=[name.strip() for name in field(r"^levels: (.+)$").split("|")],
            cards=parse_markdown("## " + body),
        )
    return decks
