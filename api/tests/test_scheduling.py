"""The schedulers on their own: no database, no HTTP, just numbers in and numbers out."""

from datetime import UTC, datetime, timedelta

import pytest

from app.scheduling import CardState, Grade, Memory, get_scheduler
from app.scheduling.sm2 import MIN_EASE, Sm2Scheduler, next_ease

NOW = datetime(2027, 1, 4, 9, 0, tzinfo=UTC)


def study(scheduler, grades, start=NOW):
    """Review a new card with each grade in turn, each time exactly when it is due."""
    memory, now, gaps = Memory(), start, []
    for grade in grades:
        memory = scheduler.review(memory, grade, now)
        gaps.append((memory.due - now) / timedelta(days=1))
        now = memory.due
    return memory, gaps


# ---------- SM-2 ----------


def test_sm2_good_every_time_gives_the_textbook_gaps():
    _, gaps = study(Sm2Scheduler(), [Grade.GOOD] * 5)
    assert gaps == [1, 6, 15, 38, 95]  # each is the last x 2.5 (rounded)


def test_sm2_easy_grows_faster_and_hard_slower_than_good():
    def fifth_gap(grade):
        return study(Sm2Scheduler(), [grade] * 5)[1][-1]

    assert fifth_gap(Grade.EASY) > fifth_gap(Grade.GOOD) > fifth_gap(Grade.HARD)


@pytest.mark.parametrize(("quality", "change"), [(5, 0.10), (4, 0.0), (3, -0.14)])
def test_sm2_ease_changes_by_the_published_amounts(quality, change):
    assert next_ease(2.5, quality) == pytest.approx(2.5 + change)


def test_sm2_ease_never_drops_below_the_floor():
    memory, _ = study(Sm2Scheduler(), [Grade.HARD] * 30)
    assert memory.ease == MIN_EASE


def test_sm2_forgetting_restarts_the_gaps_but_keeps_the_ease():
    before, _ = study(Sm2Scheduler(), [Grade.EASY] * 4)
    after = Sm2Scheduler().review(before, Grade.AGAIN, NOW)
    assert after.state is CardState.RELEARNING
    assert after.due == NOW + timedelta(minutes=10)
    assert (after.reps, after.lapses, after.ease) == (0, 1, before.ease)
    again = Sm2Scheduler().review(after, Grade.GOOD, NOW)
    assert again.interval_days == 1


def test_sm2_failing_a_card_you_never_learned_is_not_a_lapse():
    memory, _ = study(Sm2Scheduler(), [Grade.AGAIN, Grade.AGAIN])
    assert memory.lapses == 0 and memory.state is CardState.LEARNING


# ---------- FSRS ----------


def fsrs(retention=0.9):
    return get_scheduler("fsrs", retention, fuzz=False)


def test_fsrs_steps_a_new_card_through_minutes_then_days():
    memory, gaps = study(fsrs(), [Grade.GOOD, Grade.GOOD, Grade.GOOD])
    assert gaps[0] * 24 * 60 == pytest.approx(10)  # ten minutes
    assert gaps[1] >= 1 and gaps[2] > gaps[1]
    assert memory.state is CardState.REVIEW


def test_fsrs_wanting_to_remember_more_means_shorter_gaps():
    grades = [Grade.GOOD] * 5
    assert study(fsrs(0.95), grades)[1][-1] < study(fsrs(0.80), grades)[1][-1]


def test_fsrs_counts_a_lapse_only_for_a_learned_card():
    learned, _ = study(fsrs(), [Grade.GOOD] * 4)
    forgot = fsrs().review(learned, Grade.AGAIN, learned.due)
    assert (forgot.lapses, forgot.state) == (1, CardState.RELEARNING)


@pytest.mark.parametrize("grade", list(Grade))
def test_you_can_switch_scheduler_with_cards_in_any_state(grade):
    for history in (
        [Grade.GOOD],
        [Grade.GOOD] * 4,
        [Grade.AGAIN],
        [Grade.GOOD] * 4 + [Grade.AGAIN],
    ):
        from_sm2, _ = study(get_scheduler("sm2"), history)
        assert fsrs().review(from_sm2, grade, from_sm2.due).due > from_sm2.due
        from_fsrs, _ = study(fsrs(), history)
        assert get_scheduler("sm2").review(from_fsrs, grade, from_fsrs.due).due > from_fsrs.due


# ---------- both ----------


@pytest.mark.parametrize("name", ["sm2", "fsrs"])
def test_reviewing_never_changes_the_memory_it_was_given(name):
    memory = Memory()
    get_scheduler(name).review(memory, Grade.GOOD, NOW)
    assert memory == Memory()
