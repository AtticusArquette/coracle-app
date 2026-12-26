"""FSRS (Free Spaced Repetition Scheduler), via the open-source `fsrs` package.

FSRS models two things per card: stability (how many days until your chance of recalling it
falls to 90%) and difficulty (1-10). It then picks the gap that keeps your chance of
remembering at the retention you asked for. The maths and its fitted weights live in the
package; this file only translates between its Card and our Memory.
"""

from dataclasses import replace
from datetime import datetime

import fsrs

from app.scheduling.base import CardState, Grade, Memory

_TO_FSRS = {
    CardState.NEW: fsrs.State.Learning,
    CardState.LEARNING: fsrs.State.Learning,
    CardState.REVIEW: fsrs.State.Review,
    CardState.RELEARNING: fsrs.State.Relearning,
}
_FROM_FSRS = {
    fsrs.State.Learning: CardState.LEARNING,
    fsrs.State.Review: CardState.REVIEW,
    fsrs.State.Relearning: CardState.RELEARNING,
}


class FsrsScheduler:
    def __init__(self, desired_retention: float = 0.9, *, fuzz: bool = True) -> None:
        # Fuzz nudges longer gaps by a few per cent, so cards learned together don't all
        # come back on the same day. Off for previews and tests, which must be repeatable.
        self._scheduler = fsrs.Scheduler(desired_retention=desired_retention, enable_fuzzing=fuzz)

    def review(self, memory: Memory, grade: Grade, now: datetime) -> Memory:
        after, _log = self._scheduler.review_card(
            self._to_card(memory, now), fsrs.Rating(int(grade)), review_datetime=now
        )
        forgot = grade is Grade.AGAIN
        return replace(
            memory,
            state=_FROM_FSRS[after.state],
            due=after.due,
            last_review=now,
            interval_days=max(0.0, (after.due - now).total_seconds() / 86400),
            reps=0 if forgot else memory.reps + 1,
            lapses=memory.lapses + (1 if forgot and memory.state is CardState.REVIEW else 0),
            step=after.step,
            stability=after.stability,
            difficulty=after.difficulty,
        )

    @staticmethod
    def _to_card(memory: Memory, now: datetime) -> fsrs.Card:
        if memory.state is CardState.NEW:
            return fsrs.Card(due=now)
        state = _TO_FSRS[memory.state]
        # A card learned under SM-2 has no FSRS numbers yet. Its current interval is a fair
        # first guess at stability, and 5 is the middle of the difficulty scale.
        return fsrs.Card(
            state=state,
            step=None if state is fsrs.State.Review else (memory.step or 0),
            stability=memory.stability or max(0.5, memory.interval_days),
            difficulty=memory.difficulty or 5.0,
            due=memory.due or now,
            last_review=memory.last_review,
        )
