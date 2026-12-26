"""The study session: what to review next, grading, undo, and the statistics.

Plain functions that take a session and a user. The REST routes and the Claude connector both
call these, so the two can never disagree about what is due.
"""

from collections import Counter
from dataclasses import asdict
from datetime import date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from prometheus_client import Counter as MetricCounter
from sqlalchemy import ColumnElement, case
from sqlmodel import Session, col, func, select

from app.access import own_card, own_deck
from app.models import (
    Card,
    CardRead,
    Deck,
    LevelProgress,
    Queue,
    QueueCard,
    QueueCounts,
    ReviewLog,
    User,
    utcnow,
)
from app.plans import is_pro
from app.scheduling import CardState, Grade, Memory, Scheduler, SchedulerName, get_scheduler
from app.starter import load_library

REVIEWS = MetricCounter("coracle_reviews_total", "Cards graded", ["grade"])

# A day starts at 04:00 local time, so a session that runs past midnight counts as one day.
DAY_STARTS = time(4, 0)
# Cards on a minutes-long step are shown up to this early, rather than making you wait.
LEARN_AHEAD = timedelta(minutes=20)
MATURE_DAYS = 21
IN_STEPS = (CardState.LEARNING.value, CardState.RELEARNING.value)


# ---------- days ----------


def study_date(user: User, when: datetime) -> date:
    local = when.astimezone(ZoneInfo(user.timezone))
    return (local - timedelta(hours=DAY_STARTS.hour)).date()


def day_bounds(user: User, now: datetime) -> tuple[datetime, datetime]:
    """When the current study day started and when it ends."""
    zone = ZoneInfo(user.timezone)
    today = study_date(user, now)
    start = datetime.combine(today, DAY_STARTS, tzinfo=zone)
    end = datetime.combine(today + timedelta(days=1), DAY_STARTS, tzinfo=zone)
    return start, end


# ---------- memory: database row <-> scheduler ----------


def memory_of(card: Card) -> Memory:
    return Memory(
        state=CardState(card.state),
        due=card.due,
        last_review=card.last_review,
        interval_days=card.interval_days,
        reps=card.reps,
        lapses=card.lapses,
        ease=card.ease,
        step=card.step,
        stability=card.stability,
        difficulty=card.difficulty,
    )


def apply_memory(card: Card, memory: Memory) -> None:
    for name, value in asdict(memory).items():
        setattr(card, name, value.value if isinstance(value, CardState) else value)


def _to_json(memory: Memory) -> dict[str, Any]:
    return {k: v.isoformat() if isinstance(v, datetime) else v for k, v in asdict(memory).items()}


def _from_json(data: dict[str, Any]) -> Memory:
    values = dict(data)
    values["state"] = CardState(values["state"])
    for name in ("due", "last_review"):
        if values[name] is not None:
            values[name] = datetime.fromisoformat(values[name])
    return Memory(**values)


def scheduler_for(user: User, *, fuzz: bool = True) -> Scheduler:
    name = user.scheduler if is_pro(user) else SchedulerName.SM2.value
    return get_scheduler(name, user.desired_retention, fuzz=fuzz)


# ---------- the queue ----------


def _in_scope(
    user: User, deck_id: int | None, tag: str | None, level: int | None = None
) -> list[ColumnElement[bool]]:
    where = [col(Deck.owner_id) == user.id, col(Card.suspended).is_(False)]
    if deck_id is not None:
        where.append(col(Card.deck_id) == deck_id)
    if tag:
        where.append(col(Card.tag) == tag)
    if level:
        where.append(col(Card.level) == level)
    return where


def new_left_today(session: Session, user: User, now: datetime) -> int:
    start, _ = day_bounds(user, now)
    started = session.exec(
        select(func.count()).where(
            col(ReviewLog.user_id) == user.id,
            col(ReviewLog.reviewed_at) >= start,
            col(ReviewLog.state_before) == CardState.NEW.value,
        )
    ).one()
    return max(0, user.new_per_day - started)


def queue_counts(
    session: Session,
    user: User,
    deck_id: int | None = None,
    tag: str | None = None,
    level: int | None = None,
) -> QueueCounts:
    now = utcnow()
    _, day_end = day_bounds(user, now)
    scope = _in_scope(user, deck_id, tag, level)

    def count(*where: ColumnElement[bool]) -> int:
        return session.exec(
            select(func.count()).select_from(Card).join(Deck).where(*scope, *where)
        ).one()

    unseen = count(col(Card.state) == CardState.NEW.value)
    today = min(unseen, new_left_today(session, user, now))
    return QueueCounts(
        learning=count(col(Card.state).in_(IN_STEPS)),
        due=count(col(Card.state) == CardState.REVIEW.value, col(Card.due) < day_end),
        new=today,
        held_back=unseen - today,
    )


def _queue_card(card: Card, deck: Deck, scheduler: Scheduler, now: datetime) -> QueueCard:
    memory = memory_of(card)
    previews: dict[int, float] = {}
    for grade in Grade:
        due = scheduler.review(memory, grade, now).due
        previews[int(grade)] = round((due - now).total_seconds() / 60, 1) if due else 0.0
    return QueueCard(
        **CardRead.model_validate(card).model_dump(),
        deck_name=deck.name,
        language=deck.language,
        previews=previews,
    )


def get_queue(
    session: Session,
    user: User,
    deck_id: int | None = None,
    tag: str | None = None,
    level: int | None = None,
    limit: int = 50,
) -> Queue:
    """Cards to study now: steps that are ready, then reviews, then new cards, then steps
    that are nearly ready."""
    if deck_id is not None:
        own_deck(session, user, deck_id)
    now = utcnow()
    _, day_end = day_bounds(user, now)
    scope = _in_scope(user, deck_id, tag, level)
    base = select(Card, Deck).join(Deck).where(*scope)
    in_steps = col(Card.state).in_(IN_STEPS)

    ready = session.exec(
        base.where(in_steps, col(Card.due) <= now).order_by(col(Card.due)).limit(limit)
    ).all()
    reviews = session.exec(
        base.where(col(Card.state) == CardState.REVIEW.value, col(Card.due) < day_end)
        .order_by(col(Card.due))
        .limit(limit)
    ).all()

    # New cards take turns between decks, so a daily allowance of 20 isn't 20 cards from
    # whichever deck comes first. The queue is asked for again after every card, so a deck's
    # turn has to include the new cards already started from it today.
    day_start, _ = day_bounds(user, now)
    started_today = (
        select(func.count())
        .where(
            col(ReviewLog.deck_id) == col(Card.deck_id),
            col(ReviewLog.reviewed_at) >= day_start,
            col(ReviewLog.state_before) == CardState.NEW.value,
        )
        .correlate(Card)
        .scalar_subquery()
    )
    # Within a deck, level 1 comes before level 2, and so on.
    order = [col(Card.level), col(Card.id)]
    place = func.row_number().over(partition_by=col(Card.deck_id), order_by=order)
    fresh = session.exec(
        base.where(col(Card.state) == CardState.NEW.value)
        .order_by(place + started_today, col(Card.deck_id))
        .limit(min(limit, new_left_today(session, user, now)))
    ).all()
    soon = session.exec(
        base.where(in_steps, col(Card.due) > now, col(Card.due) <= now + LEARN_AHEAD)
        .order_by(col(Card.due))
        .limit(limit)
    ).all()

    preview = scheduler_for(user, fuzz=False)
    rows = [*ready, *reviews, *fresh, *soon][:limit]
    return Queue(
        cards=[_queue_card(card, deck, preview, now) for card, deck in rows],
        counts=queue_counts(session, user, deck_id, tag, level),
    )


def practice_cards(
    session: Session,
    user: User,
    deck_id: int | None = None,
    tag: str | None = None,
    level: int | None = None,
    typed: bool = False,
    limit: int = 30,
) -> list[QueueCard]:
    """Random cards for extra practice. The web app doesn't grade these, so your schedule
    stays as it was."""
    if deck_id is not None:
        own_deck(session, user, deck_id)
    query = select(Card, Deck).join(Deck).where(*_in_scope(user, deck_id, tag, level))
    if typed:
        query = query.where(col(Card.check_mode) != "")
    rows = list(session.exec(query.order_by(func.random()).limit(limit)).all())
    preview, now = scheduler_for(user, fuzz=False), utcnow()
    return [_queue_card(card, deck, preview, now) for card, deck in rows]


# ---------- levels ----------

CLEARED = 0.8  # the share of a level's cards you need to have learned


def level_progress(session: Session, user: User, deck: Deck) -> list[LevelProgress]:
    """How far you are in each level of a deck. Empty if its cards have no levels."""
    learned = func.sum(case((col(Card.state) == CardState.REVIEW.value, 1), else_=0))
    rows = session.exec(
        select(Card.level, func.count(), learned)
        .where(col(Card.deck_id) == deck.id, col(Card.suspended).is_(False), col(Card.level) > 0)
        .group_by(col(Card.level))
        .order_by(col(Card.level))
    ).all()
    source = load_library().get(deck.library_slug)
    names = dict(enumerate(source.levels if source else [], start=1))
    return [
        LevelProgress(
            level=level,
            name=names.get(level) or f"Level {level}",
            cards=cards,
            learned=known,
            cleared=known >= CLEARED * cards,
        )
        for level, cards, known in rows
    ]


# ---------- grading ----------


def grade_card(
    session: Session, user: User, card_id: int, grade: Grade, duration_ms: int = 0
) -> Card:
    card = own_card(session, user, card_id)
    now = utcnow()
    before = memory_of(card)
    apply_memory(card, scheduler_for(user).review(before, grade, now))
    assert user.id is not None  # noqa: S101
    session.add(card)
    session.add(
        ReviewLog(
            user_id=user.id,
            card_id=card.id,
            deck_id=card.deck_id,
            grade=int(grade),
            reviewed_at=now,
            duration_ms=duration_ms,
            state_before=before.state.value,
            before=_to_json(before),
        )
    )
    session.commit()  # the card and its log are saved together, or not at all
    session.refresh(card)
    REVIEWS.labels(grade.name.lower()).inc()
    return card


def undo_last(session: Session, user: User) -> Card:
    """Take back the most recent grade: put the card's memory back and drop the log row."""
    log = session.exec(
        select(ReviewLog)
        .where(col(ReviewLog.user_id) == user.id)
        .order_by(col(ReviewLog.id).desc())
        .limit(1)
    ).first()
    card = session.get(Card, log.card_id) if log and log.card_id else None
    if log is None or card is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "There is no review to undo")
    apply_memory(card, _from_json(log.before))
    session.add(card)
    session.delete(log)
    session.commit()
    session.refresh(card)
    return card


# ---------- statistics ----------


def _streak(days: set[date], today: date) -> int:
    # Not having studied YET today doesn't break the streak; missing yesterday does.
    day = today if today in days else today - timedelta(days=1)
    streak = 0
    while day in days:
        streak += 1
        day -= timedelta(days=1)
    return streak


def get_stats(session: Session, user: User, history_days: int = 182) -> dict[str, Any]:
    now = utcnow()
    today = study_date(user, now)
    counts = queue_counts(session, user)
    logs = session.exec(
        select(
            ReviewLog.reviewed_at, ReviewLog.grade, ReviewLog.state_before, ReviewLog.duration_ms
        ).where(col(ReviewLog.user_id) == user.id)
    ).all()
    per_day = Counter(study_date(user, when) for when, *_ in logs)
    todays = [log for log in logs if study_date(user, log[0]) == today]
    basic: dict[str, Any] = {
        "due_now": counts.learning + counts.due + counts.new,
        "held_back": counts.held_back,
        "reviewed_today": len(todays),
        "streak_days": _streak(set(per_day), today),
        "total_reviews": len(logs),
    }
    if not is_pro(user):
        return basic

    month_ago = now - timedelta(days=30)
    # Retention: of the cards that had reached a schedule of days, how many were remembered?
    recalls = [g for when, g, before, _ in logs if before == "review" and when >= month_ago]
    owned = list(session.exec(select(Card, Deck).join(Deck).where(*_in_scope(user, None, None))))
    stages = Counter(_stage(card) for card, _ in owned)
    forecast = Counter(
        max(today, study_date(user, card.due)) for card, _ in owned if card.due is not None
    )
    leeches = sorted((r for r in owned if r[0].lapses > 0), key=lambda r: -r[0].lapses)[:10]
    decks: dict[int, dict[str, Any]] = {}
    for card, deck in owned:
        row = decks.setdefault(
            card.deck_id, {"name": deck.name, "cards": 0, "mature": 0, "seen": 0}
        )
        row["cards"] += 1
        row["seen"] += card.state != CardState.NEW.value
        row["mature"] += _stage(card) == "mature"
    days = [today - timedelta(days=n) for n in reversed(range(history_days))]
    ahead = [today + timedelta(days=n) for n in range(14)]
    return basic | {
        "minutes_today": round(sum(log[3] for log in todays) / 60000, 1),
        "retention_30d": round(sum(g > 1 for g in recalls) / len(recalls), 3) if recalls else None,
        "stages": {name: stages[name] for name in ("new", "learning", "young", "mature")},
        "history": [{"date": d.isoformat(), "reviews": per_day[d]} for d in days],
        "forecast": [{"date": d.isoformat(), "due": forecast[d]} for d in ahead],
        "hardest": [
            {"id": c.id, "deck_id": c.deck_id, "front": c.front, "deck": d.name, "lapses": c.lapses}
            for c, d in leeches
        ],
        "decks": [{"id": deck_id, **row} for deck_id, row in decks.items()],
    }


def _stage(card: Card) -> str:
    if card.state == CardState.NEW.value:
        return "new"
    if card.state != CardState.REVIEW.value:
        return "learning"
    return "mature" if card.interval_days >= MATURE_DAYS else "young"
