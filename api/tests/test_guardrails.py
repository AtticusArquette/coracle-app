"""The public server's protections. `public` turns them on, as Railway would."""

import pytest
from pydantic import ValidationError
from sqlalchemy.pool import NullPool

from app import db, guardrails
from app.config import Settings, get_settings
from tests.conftest import register_and_login

CODE = "a-long-invite-code"
PASSWORD = "correct horse battery"


@pytest.fixture
def public(client, monkeypatch):
    def configure(**settings):
        monkeypatch.setenv("RAILWAY_ENVIRONMENT_NAME", "production")
        monkeypatch.setenv("EDITION", "personal")
        for name, value in settings.items():
            monkeypatch.setenv(name.upper(), str(value))
        get_settings.cache_clear()

    yield configure
    get_settings.cache_clear()


def sign_up(client, username="new-example", code="", ip="198.51.100.1"):
    body = {"username": username, "password": PASSWORD, "code": code}
    return client.post("/api/auth/register", json=body, headers={"X-Real-IP": ip}).status_code


def log_in(client, username, password, ip="198.51.100.1"):
    form = {"username": username, "password": password}
    return client.post("/api/auth/login", data=form, headers={"X-Real-IP": ip}).status_code


def test_railway_switches_the_guardrails_on_and_signups_off(client, public):
    assert client.get("/api/version").json()["signups"] == "open"
    public()
    assert get_settings().public
    assert client.get("/api/version").json()["signups"] == "closed"
    assert sign_up(client) == 403


def test_invite_code(client, public):
    public(signup_code=CODE)
    assert sign_up(client) == 403
    assert sign_up(client, code="wrong") == 403
    assert sign_up(client, code=CODE) == 201


def test_invite_code_cannot_be_guessed_at_speed(client, public):
    public(signup_code=CODE)
    assert [sign_up(client, code=str(i)) for i in range(11)] == [403] * 10 + [429]
    assert sign_up(client, code=CODE, ip="198.51.100.2") == 201  # others aren't affected


def test_a_short_invite_code_stops_the_server_starting(public):
    public(signup_code="1234")
    with pytest.raises(ValidationError, match="12 characters"):
        get_settings()


def test_accounts_stop_at_the_ceiling(client, public):
    public(signups_open=True, max_accounts=2)
    assert [sign_up(client, f"{i}-example") for i in range(3)] == [201, 201, 403]


def test_wrong_passwords_lock_the_guesser_out_but_not_the_owner(client, public):
    register_and_login(client)
    public()
    assert [log_in(client, "ana-example", "nope") for _ in range(6)] == [401] * 5 + [429]
    assert log_in(client, "ana-example", PASSWORD) == 429  # even if they now have it
    assert log_in(client, "ana-example", PASSWORD, ip="198.51.100.2") == 200


def test_one_address_cannot_work_through_many_accounts(client, public):
    public()
    tries = [log_in(client, f"{i}-example", "nope") for i in range(21)]
    assert tries == [401] * 20 + [429]


def test_flood_of_requests_is_refused_but_health_checks_never_are(client, public, monkeypatch):
    public()
    monkeypatch.setattr(guardrails.requests, "limit", 3)
    assert [client.get("/api/version").status_code for _ in range(4)] == [200] * 3 + [429]
    assert client.get("/api/readyz").status_code == 200


def test_limits_wear_off(monkeypatch):
    now = [0.0]
    monkeypatch.setattr(guardrails.time, "monotonic", lambda: now[0])
    limiter = guardrails.RateLimiter(1, 60)
    limiter.add("a")
    assert limiter.blocked("a") and not limiter.blocked("b")
    now[0] = 61
    assert not limiter.blocked("a")


def test_api_docs_are_hidden(client, public):
    public()
    for path in ("/api/docs", "/api/openapi.json", "/api/docs-static/swagger-ui.css"):
        assert client.get(path).status_code == 404


def test_account_ceilings(client, auth, public):
    public(max_decks_each=2, max_cards_each=3)
    first, second, third = (
        client.post("/api/decks", json={"name": n}, headers=auth) for n in "abc"
    )
    assert (second.status_code, third.status_code) == (201, 403)
    cards = [{"front": f"q{i}", "back": "a"} for i in range(4)]
    url = f"/api/decks/{first.json()['id']}/cards/bulk"
    assert client.post(url, json=cards, headers=auth).status_code == 403
    assert client.post(url, json=cards[:3], headers=auth).status_code == 201


def test_a_library_deck_can_be_kept_private(client, auth, public):
    public(library_hidden="infra-ascent, go")
    slugs = {d["slug"] for d in client.get("/api/library", headers=auth).json()}
    assert "bash" in slugs and not slugs & {"infra-ascent", "go"}
    assert client.post("/api/library/go", headers=auth).status_code == 404


@pytest.mark.parametrize("scheme", ["postgres", "postgresql", "postgresql+psycopg"])
def test_a_hosts_database_url_gets_our_driver(scheme):
    settings = Settings(database_url=f"{scheme}://u:p@h:5432/d")
    assert settings.database_url == "postgresql+psycopg://u:p@h:5432/d"


@pytest.mark.parametrize("sleeps", [True, False])
def test_sleeping_server_keeps_no_connections_open(monkeypatch, sleeps):
    # create_engine doesn't connect, so no Postgres is needed here.
    monkeypatch.setattr(db, "_engine", None)
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@nowhere/d")
    monkeypatch.setenv("SLEEPS_WHEN_IDLE", str(sleeps))
    get_settings.cache_clear()
    assert isinstance(db.get_engine().pool, NullPool) is sleeps
    get_settings.cache_clear()


def test_open_signups_stop_at_fifty_unless_told_otherwise(client, public):
    public(signups_open=True)
    assert client.get("/api/version").json()["signups"] == "open"
    assert get_settings().max_accounts == 50
