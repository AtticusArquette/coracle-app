"""What every scheduler takes and returns."""

from dataclasses import dataclass
from datetime import datetime
from enum import IntEnum, StrEnum
from typing import Protocol


class Grade(IntEnum):
    """How well you remembered. IntEnum: each member is also a plain int (Grade.GOOD == 3)."""

    AGAIN = 1  # forgot it
    HARD = 2  # got there, with effort
    GOOD = 3  # remembered
    EASY = 4  # instant


class CardState(StrEnum):
    NEW = "new"  # never reviewed
    LEARNING = "learning"  # first few minutes of its life
    REVIEW = "review"  # on a schedule of days
    RELEARNING = "relearning"  # was on a schedule, then forgotten


class SchedulerName(StrEnum):
    SM2 = "sm2"
    FSRS = "fsrs"


@dataclass(frozen=True, slots=True)
class Memory:
    """Everything a scheduler remembers about one card.

    frozen=True makes it read-only: a scheduler returns a NEW Memory rather than changing the
    one it was given. That is what makes "preview all four grades" safe.
    """

    state: CardState = CardState.NEW
    due: datetime | None = None
    last_review: datetime | None = None
    interval_days: float = 0.0
    reps: int = 0  # successful reviews in a row
    lapses: int = 0  # times it was forgotten after being learned
    ease: float = 2.5  # SM-2 only
    step: int | None = None  # FSRS only, like the next two
    stability: float | None = None
    difficulty: float | None = None


class Scheduler(Protocol):
    # A Protocol is Python's version of a TypeScript interface: any class with this method
    # fits, without having to inherit from anything.
    def review(self, memory: Memory, grade: Grade, now: datetime) -> Memory: ...
