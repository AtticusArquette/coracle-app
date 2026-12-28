"""Database tables and the shapes the API accepts and returns.

SQLModel lets one class be both: `table=True` makes it a table; without it, a class is a
plain Pydantic model used to validate request bodies and shape responses. Keeping them
apart means a client can never set fields it shouldn't, such as `owner_id` or `plan`.
"""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated, Any, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import StringConstraints, field_validator
from sqlalchemy import JSON, DateTime, Dialect, TypeDecorator
from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    """A time that always comes back from the database labelled as UTC.

    Postgres keeps the time zone but may answer in its own; SQLite (the tests) drops it. Without
    this, Python would refuse to compare a time from SQLite with utcnow() ("can't compare
    offset-naive and offset-aware datetimes").
    """

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return None if value is None else value.astimezone(UTC)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


class Plan(StrEnum):
    FREE = "free"
    PRO = "pro"


# ---------- users ----------


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    # Accounts from before 1.8 may still have the email address they signed up with here.
    username: str = Field(unique=True, index=True, max_length=320)
    password_hash: str  # Argon2 hash, never the password itself
    recovery_hash: str = Field(default="", max_length=64)  # SHA-256 of the recovery code
    name: str = Field(default="", max_length=40)  # what to call you; empty means your username
    plan: Plan = Field(default=Plan.FREE)
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    # Goes into every login token; adding 1 (on a password change) logs out all devices.
    token_version: int = 0
    onboarded: bool = False  # has finished or skipped the walkthrough
    guest: bool = False  # pressed Skip login (app/guests.py)
    # Study settings
    timezone: str = Field(default="Europe/London", max_length=64)
    new_per_day: int = 20
    scheduler: str = Field(default="fsrs", max_length=10)
    desired_retention: float = 0.9


# Letters, digits, - and _, kept in lower case. No @, so it can't be an email address.
Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        pattern=r"^[A-Za-z0-9_-]+$",
        min_length=3,
        max_length=30,
    ),
]


class UserCreate(SQLModel):
    username: Username
    password: str = Field(min_length=8, max_length=128)
    code: str = Field(default="", max_length=100)  # the invite code, where one is needed


class UserRead(SQLModel):
    id: int
    username: str
    has_recovery_code: bool = False
    guest: bool = False
    name: str
    plan: Plan
    created_at: datetime
    onboarded: bool
    timezone: str
    new_per_day: int
    scheduler: str
    desired_retention: float


class UserCreated(UserRead):
    recovery_code: str  # shown this once: only its hash is kept


class RecoveryCode(SQLModel):
    recovery_code: str


class Recover(SQLModel):
    username: str = Field(max_length=320)
    recovery_code: str = Field(max_length=100)
    new_password: str = Field(min_length=8, max_length=128)


class UserSettings(SQLModel):
    # As in the other *Update models: only the fields that are sent change.
    name: str = Field(default="", max_length=40)
    onboarded: bool = False
    timezone: str = Field(default="Europe/London", max_length=64)
    new_per_day: int = Field(default=20, ge=0, le=500)
    scheduler: Literal["sm2", "fsrs"] = "fsrs"
    desired_retention: float = Field(default=0.9, ge=0.7, le=0.97)

    @field_validator("timezone")
    @classmethod
    def _known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError, OSError) as err:
            raise ValueError(f"Unknown time zone: {value}") from err
        return value


class PasswordChange(SQLModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class UsernameChange(SQLModel):
    username: Username
    password: str = Field(max_length=128)


class PasswordConfirm(SQLModel):
    password: str = Field(max_length=128)


class ApiKey(SQLModel, table=True):
    """A key for the Claude connector. Only its hash is stored, like a password."""

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    name: str = Field(max_length=60)
    prefix: str = Field(max_length=16)  # the first characters, so you can tell keys apart
    key_hash: str = Field(unique=True, index=True, max_length=64)
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    last_used_at: datetime | None = Field(default=None, sa_type=UTCDateTime)


class ApiKeyCreate(SQLModel):
    name: str = Field(min_length=1, max_length=60)


class ApiKeyRead(SQLModel):
    id: int
    name: str
    prefix: str
    created_at: datetime
    last_used_at: datetime | None


class ApiKeyCreated(ApiKeyRead):
    key: str  # shown once, at creation, and never again


class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"  # noqa: S105  # the OAuth2 token type, not a secret


class Recovered(Token):
    recovery_code: str  # the old one is used up


# ---------- decks ----------


class Deck(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    owner_id: int = Field(foreign_key="user.id", index=True)
    name: str = Field(max_length=100)
    description: str = Field(default="", max_length=500)
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    language: str = Field(default="", max_length=20)  # e.g. "zh-CN": adds a listen button
    library_slug: str = Field(default="", max_length=60)  # which ready-made deck it came from


class DeckCreate(SQLModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=500)
    language: str = Field(default="", max_length=20)


class DeckUpdate(SQLModel):
    # Every field optional: PATCH changes only what is sent.
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    language: str | None = Field(default=None, max_length=20)


class DeckRead(SQLModel):
    id: int
    name: str
    description: str
    created_at: datetime
    language: str
    library_slug: str
    card_count: int = 0
    due_count: int = 0
    new_count: int = 0


# ---------- cards ----------


class Card(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    deck_id: int = Field(foreign_key="deck.id", index=True)
    front: str = Field(max_length=2000)
    back: str = Field(max_length=5000)
    created_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)
    tag: str = Field(default="", max_length=100, index=True)
    # Cards you answer by typing: accepted commands, one per line. check_mode says how they
    # are checked: "run" executes yours in the browser's Bash and compares the result,
    # "match" compares the text. Empty means an ordinary flip card.
    answers: str = Field(default="", max_length=2000)
    check_mode: str = Field(default="", max_length=5)
    suspended: bool = False  # kept, but left out of reviews
    # 1 to 3, or 0 for a card with no level. objective: the line of an exam's specification it
    # belongs to, such as "CKA: Troubleshooting".
    level: int = 0
    objective: str = Field(default="", max_length=120)
    # The scheduler's memory of this card (app/scheduling/base.py: Memory)
    state: str = Field(default="new", max_length=10)
    due: datetime | None = Field(default=None, sa_type=UTCDateTime, index=True)
    last_review: datetime | None = Field(default=None, sa_type=UTCDateTime)
    interval_days: float = 0.0
    reps: int = 0
    lapses: int = 0
    ease: float = 2.5
    step: int | None = None
    stability: float | None = None
    difficulty: float | None = None
    # For imports: which source card this is, and a hash of what was imported, so a later
    # import can update it without overwriting a card you have edited yourself.
    source_key: str = Field(default="", max_length=64, index=True)
    source_hash: str = Field(default="", max_length=64)


CheckMode = Literal["", "run", "match"]


class CardCreate(SQLModel):
    front: str = Field(min_length=1, max_length=2000)
    back: str = Field(min_length=1, max_length=5000)
    tag: str = Field(default="", max_length=100)
    answers: str = Field(default="", max_length=2000)
    check_mode: CheckMode = ""
    level: int = Field(default=0, ge=0, le=3)
    objective: str = Field(default="", max_length=120)


class CardUpdate(SQLModel):
    front: str | None = Field(default=None, min_length=1, max_length=2000)
    back: str | None = Field(default=None, min_length=1, max_length=5000)
    tag: str | None = Field(default=None, max_length=100)
    answers: str | None = Field(default=None, max_length=2000)
    check_mode: CheckMode | None = None
    suspended: bool | None = None
    level: int | None = Field(default=None, ge=0, le=3)
    objective: str | None = Field(default=None, max_length=120)


class CardRead(SQLModel):
    id: int
    deck_id: int
    front: str
    back: str
    created_at: datetime
    tag: str
    answers: str
    check_mode: str
    level: int
    objective: str
    suspended: bool
    state: str
    due: datetime | None
    interval_days: float
    lapses: int


# ---------- reviews ----------


class ReviewLog(SQLModel, table=True):
    """One row per grade. The history behind stats, streaks, undo and the daily new limit."""

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    # Empty once the card or deck is deleted: the history stays, so your streak does too.
    card_id: int | None = Field(default=None, foreign_key="card.id", index=True)
    deck_id: int | None = Field(default=None, foreign_key="deck.id", index=True)
    grade: int
    reviewed_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime, index=True)
    duration_ms: int = 0
    state_before: str = Field(max_length=10)
    before: dict[str, Any] = Field(default_factory=dict, sa_type=JSON)  # for undo


class ReviewIn(SQLModel):
    grade: int = Field(ge=1, le=4)
    duration_ms: int = Field(default=0, ge=0, le=3_600_000)


class QueueCard(CardRead):
    deck_name: str
    language: str
    previews: dict[int, float]  # what each button would do: grade -> minutes until next time


class QueueCounts(SQLModel):
    learning: int = 0
    due: int = 0
    new: int = 0  # as many as today's limit still allows
    held_back: int = 0  # new cards that have to wait because of that limit


class Queue(SQLModel):
    cards: list[QueueCard]
    counts: QueueCounts


class ReviewResult(SQLModel):
    card: CardRead
    counts: QueueCounts


# ---------- levels and master exams ----------


class LevelProgress(SQLModel):
    level: int
    name: str
    cards: int
    learned: int  # on a schedule of days: past the first few steps
    cleared: bool


class ExamAttempt(SQLModel, table=True):
    """One go at a deck's master exam."""

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    slug: str = Field(max_length=60, index=True)  # the library deck it belongs to
    right: int
    total: int
    passed: bool
    seconds: int = 0
    by_level: dict[str, list[int]] = Field(default_factory=dict, sa_type=JSON)  # [right, asked]
    taken_at: datetime = Field(default_factory=utcnow, sa_type=UTCDateTime)


class ExamSummary(SQLModel):
    slug: str
    name: str
    questions: int
    minutes: int
    pass_percent: int
    self_marked: bool
    attempts: int = 0
    best_percent: int | None = None
    passed: bool = False
    cards: int = 0  # in the deck
    learned: int = 0  # of those, how many you have on a schedule of days


class ExamOption(SQLModel):
    id: str
    text: str


class ExamQuestion(SQLModel):
    """A question as you see it: the right option isn't in here."""

    id: str
    kind: Literal["choice", "typed", "self"]
    level: int
    objective: str
    prompt: str
    options: list[ExamOption] = Field(default_factory=list)
    # typed: run or compared in the browser. self: the answer to mark yourself against.
    answers: str = ""
    check_mode: str = ""
    back: str = ""


class ExamPaper(ExamSummary):
    paper: list[ExamQuestion]


class ExamAnswers(SQLModel):
    # Question id -> the option chosen, or "right" / "wrong" for typed and self-marked ones.
    answers: dict[str, Annotated[str, StringConstraints(max_length=40)]] = Field(max_length=60)
    seconds: int = Field(default=0, ge=0, le=86_400)


class ExamMark(SQLModel):
    id: str
    level: int
    objective: str
    prompt: str
    right: bool
    chosen: str  # in words, not an id
    correct: str
    why: str


class ExamResult(SQLModel):
    right: int
    total: int
    percent: int
    passed: bool
    by_level: dict[str, list[int]]
    marks: list[ExamMark]


# ---------- importing and the library ----------


class ImportIn(SQLModel):
    format: Literal["csv", "tsv", "md"]
    text: str = Field(min_length=1, max_length=2_000_000)


class ImportResult(SQLModel):
    added: int = 0
    updated: int = 0
    unchanged: int = 0
    kept_yours: int = 0  # changed in the source, but you had edited the card: yours wins
    problems: list[str] = Field(default_factory=list)


class LibraryDeck(SQLModel):
    slug: str
    name: str
    description: str
    group: str
    card_count: int
    typed_count: int
    levels: list[str]  # what each level is called
    level_counts: list[int]  # how many cards it has
    installed_deck_id: int | None = None
    locked: bool = False  # needs a key to add (Hidden Booty)


class LibraryKey(SQLModel):
    key: str = Field(default="", max_length=200)


class LibraryInstall(ImportResult):
    deck_id: int
