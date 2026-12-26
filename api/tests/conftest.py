"""Shared test setup: a fresh in-memory SQLite database for every test."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine, select

# Settings are read from the environment, so set these before the app is imported.
os.environ["SECRET_KEY"] = "test-secret-key-that-is-at-least-32-characters"
os.environ["DATABASE_URL"] = "sqlite://"
# The edition with limits, so the plan rules are tested. test_edition.py covers "personal".
os.environ["EDITION"] = "commercial"
# Stand-in Swagger UI files, so /api/docs is tested the way the Docker image serves it.
os.environ["DOCS_STATIC_DIR"] = str(Path(__file__).parent / "docs-static")

from app import db, guardrails  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.db import get_session  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client() -> Iterator[TestClient]:
    get_settings.cache_clear()
    for limiter in guardrails.ALL:
        limiter.clear()
    # StaticPool: every connection is the same one, so the in-memory database survives
    # between requests within a test, and a new test gets a new, empty database.
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    db._engine = engine  # what /api/readyz checks

    def session_override() -> Iterator[Session]:
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = session_override
    yield TestClient(app)
    app.dependency_overrides.clear()
    db._engine = None


def register_and_login(client: TestClient, username: str = "ana-example") -> dict[str, str]:
    """Create an account and return the header that proves who you are."""
    password = "correct horse battery"
    assert (
        client.post(
            "/api/auth/register", json={"username": username, "password": password}
        ).status_code
        == 201
    )
    r = client.post("/api/auth/login", data={"username": username, "password": password})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def auth(client: TestClient) -> dict[str, str]:
    return register_and_login(client)


@pytest.fixture
def pro(client: TestClient, auth: dict[str, str]) -> dict[str, str]:
    """Like `auth`, but the account is on the Pro plan."""
    from app.models import Plan, User

    with Session(db._engine) as session:
        user = session.exec(select(User)).one()
        user.plan = Plan.PRO
        session.add(user)
        session.commit()
    return auth
