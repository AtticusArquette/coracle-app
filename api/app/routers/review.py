"""Studying: the queue, grading, undo and statistics."""

from typing import Annotated, Any

from fastapi import APIRouter, Query

from app import study
from app.models import Card, CardRead, Queue, QueueCard, ReviewIn, ReviewResult
from app.scheduling import Grade
from app.security import CurrentUser, SessionDep

router = APIRouter(prefix="/api/review", tags=["review"])


@router.get("/queue", response_model=Queue)
def queue(
    user: CurrentUser,
    session: SessionDep,
    deck_id: int | None = None,
    tag: str | None = None,
    level: Annotated[int | None, Query(ge=1, le=3)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> Queue:
    return study.get_queue(session, user, deck_id, tag, level, limit)


@router.get("/practice", response_model=list[QueueCard])
def practice(
    user: CurrentUser,
    session: SessionDep,
    deck_id: int | None = None,
    tag: str | None = None,
    level: Annotated[int | None, Query(ge=1, le=3)] = None,
    typed: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> list[QueueCard]:
    return study.practice_cards(session, user, deck_id, tag, level, typed, limit)


@router.post("/cards/{card_id}", response_model=ReviewResult)
def grade(card_id: int, body: ReviewIn, user: CurrentUser, session: SessionDep) -> ReviewResult:
    card = study.grade_card(session, user, card_id, Grade(body.grade), body.duration_ms)
    return ReviewResult(
        card=CardRead.model_validate(card), counts=study.queue_counts(session, user)
    )


@router.post("/undo", response_model=CardRead)
def undo(user: CurrentUser, session: SessionDep) -> Card:
    return study.undo_last(session, user)


@router.get("/stats")
def stats(user: CurrentUser, session: SessionDep) -> dict[str, Any]:
    return study.get_stats(session, user)
