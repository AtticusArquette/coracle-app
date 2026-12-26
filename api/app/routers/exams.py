"""Master exams: what there is, a fresh paper, and marking one."""

from fastapi import APIRouter, HTTPException, status
from sqlmodel import Session, col, func, select

from app import exams
from app.models import (
    Card,
    Deck,
    ExamAnswers,
    ExamAttempt,
    ExamPaper,
    ExamResult,
    ExamSummary,
    User,
)
from app.routers.library import closed_to
from app.scheduling import CardState
from app.security import CurrentUser, SessionDep
from app.starter import StarterDeck, load_library

router = APIRouter(prefix="/api/exams", tags=["exams"])


def _find(slug: str, session: Session, user: User) -> StarterDeck:
    deck = load_library().get(slug)
    if deck is None or slug in closed_to(session, user):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such exam")
    return deck


def _summary(session: Session, user: User, deck: StarterDeck) -> ExamSummary:
    past = session.exec(
        select(ExamAttempt).where(
            col(ExamAttempt.user_id) == user.id, col(ExamAttempt.slug) == deck.slug
        )
    ).all()
    learned = session.exec(
        select(func.count())
        .select_from(Card)
        .join(Deck)
        .where(
            Deck.owner_id == user.id,
            Deck.library_slug == deck.slug,
            Card.state == CardState.REVIEW.value,
        )
    ).one()
    return ExamSummary(
        slug=deck.slug,
        name=deck.name,
        questions=exams.size(deck),
        minutes=exams.minutes(deck),
        pass_percent=exams.PASS_PERCENT,
        self_marked=not exams.load_choices(deck.slug),
        attempts=len(past),
        best_percent=max((a.right * 100 // a.total for a in past), default=None),
        passed=any(a.passed for a in past),
        cards=len(deck.cards),
        learned=min(learned, len(deck.cards)),  # you may have added cards of your own
    )


@router.get("", response_model=list[ExamSummary])
def list_exams(user: CurrentUser, session: SessionDep) -> list[ExamSummary]:
    decks = load_library().values()
    closed = closed_to(session, user)
    return [_summary(session, user, d) for d in decks if d.slug not in closed]


@router.get("/{slug}", response_model=ExamPaper)
def start(slug: str, user: CurrentUser, session: SessionDep) -> ExamPaper:
    deck = _find(slug, session, user)
    summary = _summary(session, user, deck)
    return ExamPaper(**summary.model_dump(), paper=exams.make_paper(deck))


@router.post("/{slug}", response_model=ExamResult)
def submit(slug: str, body: ExamAnswers, user: CurrentUser, session: SessionDep) -> ExamResult:
    result = exams.mark(_find(slug, session, user), body)
    assert user.id is not None  # noqa: S101
    session.add(
        ExamAttempt(
            user_id=user.id,
            slug=slug,
            right=result.right,
            total=result.total,
            passed=result.passed,
            seconds=body.seconds,
            by_level=result.by_level,
        )
    )
    session.commit()
    return result
