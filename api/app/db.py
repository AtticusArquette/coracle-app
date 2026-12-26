"""Database engine and the per-request session."""

from collections.abc import Iterator
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect, text
from sqlalchemy.pool import NullPool
from sqlmodel import Session, create_engine

from app.config import get_settings

_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        url = get_settings().database_url
        # SQLite only: let FastAPI's worker threads share one connection.
        args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        if get_settings().sleeps_when_idle and not args:
            # A pool holds connections open between requests, and an open connection keeps a
            # container on Railway awake (and billed). Open one per request instead.
            _engine = create_engine(url, poolclass=NullPool)
        else:
            _engine = create_engine(url, connect_args=args, pool_pre_ping=True)
    return _engine


def migrate() -> None:
    """Bring the database up to date. Runs at start-up; does nothing if it already is."""
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    with get_engine().begin() as conn:
        if conn.dialect.name == "postgresql":
            # If two copies of the API start together, the second waits here for the first.
            conn.execute(text("SELECT pg_advisory_xact_lock(727274)"))
        tables = inspect(conn).get_table_names()
        config.attributes["connection"] = conn
        if "user" in tables and "alembic_version" not in tables:
            # Made by v0.1, which had no migrations: record that it is already at the first.
            command.stamp(config, "0001")
        command.upgrade(config, "head")


def get_session() -> Iterator[Session]:
    # A FastAPI dependency: one session per request, closed when the request ends.
    with Session(get_engine()) as session:
        yield session
