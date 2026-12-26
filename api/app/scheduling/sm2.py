"""SM-2, the 1987 SuperMemo algorithm, in pure Python.

The idea: each success multiplies the wait by the card's "ease factor", so the gaps grow
1 day, 6 days, 15 days, 38 days... Hard cards get a smaller ease and come back sooner.
Forget a card and it starts again from 1 day, but keeps its ease.

SM-2 grades recall 0-5. Coracle has four buttons, so they map to: Again=2, Hard=3, Good=4, Easy=5.
"""

from dataclasses import replace
from datetime import datetime, timedelta

from app.scheduling.base import CardState, Grade, Memory

MIN_EASE = 1.3  # below this, cards come back so often they become a chore
FIRST_INTERVAL = 1.0
SECOND_INTERVAL = 6.0
MAX_INTERVAL = 36500.0
RETRY_AFTER = timedelta(minutes=10)

_QUALITY = {Grade.AGAIN: 2, Grade.HARD: 3, Grade.GOOD: 4, Grade.EASY: 5}


def next_ease(ease: float, quality: int) -> float:
    """SM-2's formula. Quality 5 adds 0.10, 4 changes nothing, 3 subtracts 0.14."""
    miss = 5 - quality
    return max(MIN_EASE, ease + 0.1 - miss * (0.08 + miss * 0.02))


class Sm2Scheduler:
    def review(self, memory: Memory, grade: Grade, now: datetime) -> Memory:
        if grade is Grade.AGAIN:
            was_learned = memory.state is CardState.REVIEW
            relearning = was_learned or memory.state is CardState.RELEARNING
            return replace(
                memory,
                state=CardState.RELEARNING if relearning else CardState.LEARNING,
                due=now + RETRY_AFTER,
                last_review=now,
                interval_days=0.0,
                reps=0,
                lapses=memory.lapses + (1 if was_learned else 0),
            )

        if memory.reps == 0:
            interval = FIRST_INTERVAL
        elif memory.reps == 1:
            interval = SECOND_INTERVAL
        else:
            # The interval grows by the ease the card had BEFORE this review.
            interval = max(1.0, float(round(memory.interval_days * memory.ease)))
        interval = min(interval, MAX_INTERVAL)

        return replace(
            memory,
            state=CardState.REVIEW,
            due=now + timedelta(days=interval),
            last_review=now,
            interval_days=interval,
            reps=memory.reps + 1,
            ease=next_ease(memory.ease, _QUALITY[grade]),
        )
