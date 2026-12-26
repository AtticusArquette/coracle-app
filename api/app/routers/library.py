"""Ready-made decks: see what's there, add one, or bring yours up to date."""

from fastapi import APIRouter, HTTPException, status
from sqlmodel import Session, col, select

from app.config import get_settings
from app.guardrails import check_booty_key
from app.importing import merge_cards
from app.models import Deck, LibraryDeck, LibraryInstall, LibraryKey, User
from app.plans import check_can_add_deck
from app.security import CurrentUser, SessionDep
from app.starter import load_library

router = APIRouter(prefix="/api/library", tags=["library"])


BOOTY = "infra-ascent"  # the slug of the Hidden Booty deck
OLD_NAMES = {BOOTY: "infra-ascent interview"}  # renamed decks: Update renames your copy too


def hidden() -> set[str]:
    """Decks that aren't here at all, for anyone."""
    return {s.strip() for s in get_settings().library_hidden.split(",") if s.strip()}


def booty_locked(session: Session, user: User) -> bool:
    """Having the deck is the proof that you had the key, so nothing extra is stored."""
    settings = get_settings()
    return bool(settings.booty_key or settings.public) and BOOTY not in _installed(session, user)


def closed_to(session: Session, user: User) -> set[str]:
    """Decks this user can't open: the hidden ones, and the booty until they find the key."""
    return hidden() | ({BOOTY} if booty_locked(session, user) else set())


def _installed(session: Session, user: User) -> dict[str, Deck]:
    decks = session.exec(
        select(Deck).where(col(Deck.owner_id) == user.id, col(Deck.library_slug) != "")
    ).all()
    return {d.library_slug: d for d in decks}


@router.get("", response_model=list[LibraryDeck])
def list_library(user: CurrentUser, session: SessionDep) -> list[LibraryDeck]:
    mine = _installed(session, user)
    locked = booty_locked(session, user)
    # Locked, but no key exists: a chest nobody could open, so leave it out.
    absent = hidden() | ({BOOTY} if locked and not get_settings().booty_key else set())
    return [
        LibraryDeck(
            slug=d.slug,
            name=d.name,
            description="A treasure map, under lock and key. X marks the spot."
            if locked and d.slug == BOOTY
            else d.description,
            group=d.group,
            card_count=len(d.cards),
            typed_count=sum(bool(c["check_mode"]) for c in d.cards),
            levels=d.levels,
            level_counts=[sum(c["level"] == str(n) for c in d.cards) for n in (1, 2, 3)],
            installed_deck_id=mine[d.slug].id if d.slug in mine else None,
            locked=locked and d.slug == BOOTY,
        )
        for d in load_library().values()
        if d.slug not in absent
    ]


@router.post("/{slug}", response_model=LibraryInstall)
def install(
    slug: str, user: CurrentUser, session: SessionDep, body: LibraryKey | None = None
) -> LibraryInstall:
    """Add a ready-made deck. Calling it again updates the deck and keeps your progress."""
    source = load_library().get(slug)
    if source is None or slug in hidden():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such deck in the library")
    deck = _installed(session, user).get(slug)
    if deck is None:
        assert user.id is not None  # noqa: S101
        if slug == BOOTY and booty_locked(session, user):
            check_booty_key(user.id, body.key if body else "")
        check_can_add_deck(session, user)
        deck = Deck(
            owner_id=user.id, name=source.name, description=source.description, library_slug=slug
        )
        session.add(deck)
        session.flush()  # gets the new deck's id without committing yet
    elif deck.name == OLD_NAMES.get(slug):  # still our old name, not one you chose
        deck.name, deck.description = source.name, source.description
        session.add(deck)
    result = merge_cards(session, user, deck, source.cards)
    assert deck.id is not None  # noqa: S101
    return LibraryInstall(deck_id=deck.id, **result.model_dump())
