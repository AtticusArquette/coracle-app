"""The Claude connector: an MCP server at /mcp, so Claude can add cards and quiz you.

Every tool calls the same functions as the REST API, so ownership checks and plan limits apply
without being written twice. You connect with a key made in Settings, sent as
`Authorization: Bearer coracle_...`.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Annotated, Any

from fastapi import HTTPException
from mcp.server.mcpserver import Context, MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import Field
from sqlmodel import Session, col, select
from starlette.applications import Starlette
from starlette.responses import JSONResponse
from starlette.types import Receive, Scope, Send

from app import __version__, study
from app.access import own_deck
from app.db import get_engine
from app.importing import merge_cards
from app.models import CardCreate, Deck, User
from app.plans import check_can_add_deck, is_pro
from app.routers.account import user_for_key
from app.scheduling import Grade

INSTRUCTIONS = """Coracle is the user's spaced-repetition flashcard app.
To quiz them: call get_due_cards, ask ONE question at a time, wait for the answer, compare it with
the card's back, tell them what they missed, then call review_card (1 forgot, 2 hard, 3 good,
4 easy). Never show the back before they have answered.
To write cards: one fact per card, a specific question, a short answer. Use `backticks` for
commands."""


def _bearer(header: str | None) -> str:
    scheme, _, key = (header or "").partition(" ")
    return key.strip() if scheme.lower() == "bearer" else ""


@contextmanager
def _caller(ctx: Context[Any]) -> Iterator[tuple[Session, User]]:
    """The database session and the user behind this call, for one tool to use."""
    with Session(get_engine()) as session:
        user = user_for_key(session, _bearer((ctx.headers or {}).get("authorization")))
        if user is None:
            raise ToolError("This key is not valid. Make a new one in Coracle's Settings.")
        if not is_pro(user):
            raise ToolError("The Claude connector is a Pro feature.")
        try:
            yield session, user
        except HTTPException as err:  # the REST helpers' errors, as a message Claude can read
            raise ToolError(str(err.detail)) from err


def list_decks(ctx: Context[Any]) -> list[dict[str, Any]]:
    """The user's decks, with how many cards are due and new in each."""
    with _caller(ctx) as (session, user):
        decks = session.exec(select(Deck).where(col(Deck.owner_id) == user.id)).all()
        return [
            {"id": d.id, "name": d.name, "description": d.description}
            | study.queue_counts(session, user, d.id).model_dump()
            for d in decks
        ]


def create_deck(ctx: Context[Any], name: str, description: str = "") -> dict[str, Any]:
    """Make a new, empty deck. Returns its id."""
    with _caller(ctx) as (session, user):
        check_can_add_deck(session, user)
        assert user.id is not None  # noqa: S101
        deck = Deck(owner_id=user.id, name=name[:100], description=description[:500])
        session.add(deck)
        session.commit()
        session.refresh(deck)
        return {"id": deck.id, "name": deck.name}


def add_cards(ctx: Context[Any], deck_id: int, cards: list[CardCreate]) -> dict[str, Any]:
    """Add cards to a deck. A question that is already in the deck is not added twice.

    For a card answered by typing a command, put the accepted commands in `answers` (one per
    line) and set check_mode to "match".
    """
    with _caller(ctx) as (session, user):
        deck = own_deck(session, user, deck_id)
        return merge_cards(session, user, deck, [c.model_dump() for c in cards]).model_dump()


def get_due_cards(
    ctx: Context[Any],
    deck_id: int | None = None,
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> dict[str, Any]:
    """Cards to study now, in order. Leave out deck_id for all decks."""
    with _caller(ctx) as (session, user):
        queue = study.get_queue(session, user, deck_id, limit=limit)
        keep = {"id", "deck_name", "tag", "front", "back", "answers", "state", "level", "objective"}
        return {
            "counts": queue.counts.model_dump(),
            "cards": [c.model_dump(include=keep) for c in queue.cards],
        }


def review_card(
    ctx: Context[Any], card_id: int, grade: Annotated[int, Field(ge=1, le=4)]
) -> dict[str, Any]:
    """Record how well the user remembered: 1 forgot, 2 hard, 3 good, 4 easy."""
    with _caller(ctx) as (session, user):
        card = study.grade_card(session, user, card_id, Grade(grade))
        return {"id": card.id, "next_due": card.due.isoformat() if card.due else None}


def get_stats(ctx: Context[Any]) -> dict[str, Any]:
    """Streak, retention, progress per deck, and the cards the user keeps forgetting."""
    with _caller(ctx) as (session, user):
        return study.get_stats(session, user, history_days=14)


def build_mcp() -> tuple[MCPServer[Any], Starlette]:
    server: MCPServer[Any] = MCPServer(
        "coracle", title="Coracle", instructions=INSTRUCTIONS, version=__version__, log_level=None
    )
    for tool in (list_decks, create_deck, add_cards, get_due_cards, review_card, get_stats):
        server.add_tool(tool)
    web = server.streamable_http_app(
        streamable_http_path="/mcp",
        stateless_http=True,  # nothing kept between calls, so any replica can answer
        json_response=True,
        # The Host check stops a web page you visit from quietly calling a server on your own
        # machine. Here every call needs a secret key a page can't know, so it isn't needed.
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )
    return server, web


class McpEndpoint:
    """Refuses calls without a valid key, then hands over to the MCP server."""

    app: Starlette | None = None  # set while the API is running (main.py's lifespan)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        header = dict(scope["headers"]).get(b"authorization", b"").decode("latin-1")
        with Session(get_engine()) as session:
            known = user_for_key(session, _bearer(header)) is not None
        if not known or self.app is None:
            refusal = JSONResponse(
                {"detail": "Needs a valid Coracle key"}, 401, {"WWW-Authenticate": "Bearer"}
            )
            await refusal(scope, receive, send)
            return
        await self.app(scope, receive, send)


endpoint = McpEndpoint()
