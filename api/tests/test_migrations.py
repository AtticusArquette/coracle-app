"""Migrations build the same database as the models, and carry v0.1 data forward."""

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel

from app import db


@pytest.fixture
def engine(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool)
    monkeypatch.setattr(db, "_engine", engine)
    return engine


def test_migrated_database_matches_the_models(engine):
    db.migrate()
    with engine.connect() as conn:
        context = MigrationContext.configure(conn)
        assert compare_metadata(context, SQLModel.metadata) == []


def test_a_v0_1_database_is_upgraded_with_its_data(engine):
    with engine.begin() as conn:
        for sql in (
            'CREATE TABLE "user" (id INTEGER PRIMARY KEY, email VARCHAR(320) NOT NULL,'
            " password_hash VARCHAR NOT NULL, plan VARCHAR(4) NOT NULL,"
            " created_at DATETIME NOT NULL)",
            "CREATE TABLE deck (id INTEGER PRIMARY KEY, owner_id INTEGER NOT NULL,"
            " name VARCHAR(100) NOT NULL, description VARCHAR(500) NOT NULL,"
            " created_at DATETIME NOT NULL)",
            "CREATE TABLE card (id INTEGER PRIMARY KEY, deck_id INTEGER NOT NULL,"
            " front VARCHAR(2000) NOT NULL, back VARCHAR(5000) NOT NULL,"
            " created_at DATETIME NOT NULL)",
            "INSERT INTO card VALUES (1, 1, 'kept?', 'yes', '2026-12-12 10:00:00')",
        ):
            conn.execute(text(sql))
    db.migrate()
    db.migrate()  # starting the app a second time changes nothing
    with engine.connect() as conn:
        row = conn.execute(text("SELECT front, state, ease FROM card")).one()
        assert tuple(row) == ("kept?", "new", 2.5)
        assert "reviewlog" in inspect(conn).get_table_names()
