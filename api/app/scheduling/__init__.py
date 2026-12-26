"""Schedulers: given a card's memory state and a grade, decide when it comes back.

Two of them share one interface (see base.py): SM-2, written here in pure Python, and FSRS,
from the `fsrs` package. Neither knows about the database or HTTP, so both are easy to test.
"""

from app.scheduling.base import CardState, Grade, Memory, Scheduler, SchedulerName
from app.scheduling.fsrs_scheduler import FsrsScheduler
from app.scheduling.sm2 import Sm2Scheduler

__all__ = ["CardState", "Grade", "Memory", "Scheduler", "SchedulerName", "get_scheduler"]


def get_scheduler(name: str, desired_retention: float = 0.9, *, fuzz: bool = True) -> Scheduler:
    if SchedulerName(name) is SchedulerName.FSRS:
        return FsrsScheduler(desired_retention=desired_retention, fuzz=fuzz)
    return Sm2Scheduler()
