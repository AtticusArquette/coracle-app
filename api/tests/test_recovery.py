"""Usernames, recovery codes, and accounts from when they had email addresses."""

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, select

from app import db
from app.models import User
from tests.conftest import register_and_login

PASSWORD = "correct horse battery"
NEW = "a brand new password"


def sign_up(client, username="mia"):
    body = {"username": username, "password": PASSWORD}
    return client.post("/api/auth/register", json=body).json()["recovery_code"]


def recover(client, code, username="mia"):
    body = {"username": username, "recovery_code": code, "new_password": NEW}
    return client.post("/api/auth/recover", json=body)


def log_in(client, password, username="mia"):
    form = {"username": username, "password": password}
    return client.post("/api/auth/login", data=form).status_code


def test_the_code_sets_a_new_password_once(client):
    code = sign_up(client)
    r = recover(client, f" {code.lower().replace('-', ' ')} ")  # however it was typed
    assert r.status_code == 200 and r.json()["recovery_code"] != code
    header = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=header).json()["has_recovery_code"]
    assert (log_in(client, PASSWORD), log_in(client, NEW)) == (401, 200)
    assert recover(client, code).status_code == 403  # used up
    assert recover(client, r.json()["recovery_code"]).status_code == 200


def test_recovering_logs_other_devices_out(client):
    old = register_and_login(client, "mia")
    body = {"password": PASSWORD}
    code = client.post("/api/account/recovery", json=body, headers=old).json()["recovery_code"]
    assert recover(client, code).status_code == 200
    assert client.get("/api/auth/me", headers=old).status_code == 401


def test_wrong_code_and_unknown_name_get_the_same_answer(client):
    code = sign_up(client)
    wrong, unknown = recover(client, "AAAAA-AAAAA"), recover(client, code, "nobody")
    assert wrong.status_code == unknown.status_code == 403
    assert wrong.json() == unknown.json()


def test_only_a_hash_of_the_code_is_kept(client):
    code = sign_up(client)
    with Session(db._engine) as session:
        user = session.exec(select(User)).one()
    assert code.replace("-", "") not in user.recovery_hash.upper() and len(user.recovery_hash) == 64


def test_codes_cannot_be_guessed_at_speed(client, monkeypatch):
    from app.config import get_settings

    code = sign_up(client)
    monkeypatch.setenv("PUBLIC", "true")
    get_settings.cache_clear()
    assert [recover(client, str(i)).status_code for i in range(6)] == [403] * 5 + [429]
    assert recover(client, code).status_code == 429
    get_settings.cache_clear()


def test_an_old_account_can_swap_its_email_for_a_username(client):
    ana, _ = register_and_login(client, "ana"), register_and_login(client, "taken")
    with Session(db._engine) as session:  # as the migration leaves it
        user = session.exec(select(User).where(User.username == "ana")).one()
        user.username, user.recovery_hash = "ana@example.com", ""
        session.add(user)
        session.commit()
    assert log_in(client, PASSWORD, "Ana@example.com") == 200
    assert not client.get("/api/auth/me", headers=ana).json()["has_recovery_code"]
    assert recover(client, "", "ana@example.com").status_code == 403  # no code is not a code

    def rename(username, password=PASSWORD):
        body = {"username": username, "password": password}
        return client.post("/api/account/username", json=body, headers=ana).status_code

    assert [rename("taken"), rename("a@b.com"), rename("mia", "nope")] == [409, 422, 403]
    assert rename("Mia") == 200
    assert (log_in(client, PASSWORD), log_in(client, PASSWORD, "ana@example.com")) == (200, 401)


@pytest.mark.parametrize("name", ["ab", "x" * 31, "two words", "me@example.com"])
def test_usernames_that_are_refused(client, name):
    body = {"username": name, "password": PASSWORD}
    assert client.post("/api/auth/register", json=body).status_code == 422


def test_the_migration_keeps_accounts(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool)
    monkeypatch.setattr(db, "_engine", engine)
    with engine.begin() as conn:
        conn.execute(
            text(
                'CREATE TABLE "user" (id INTEGER PRIMARY KEY, email VARCHAR(320) NOT NULL,'
                " password_hash VARCHAR NOT NULL, plan VARCHAR(4) NOT NULL,"
                " created_at DATETIME NOT NULL)"
            )
        )
        conn.execute(text('CREATE UNIQUE INDEX ix_user_email ON "user" (email)'))
        for table, columns in (
            ("deck", "owner_id INTEGER, name VARCHAR, description VARCHAR"),
            ("card", "deck_id INTEGER, front VARCHAR, back VARCHAR"),
        ):
            sql = f"CREATE TABLE {table} (id INTEGER PRIMARY KEY, {columns}, created_at DATETIME)"
            conn.execute(text(sql))
        conn.execute(
            text("INSERT INTO \"user\" VALUES (1, 'ana@example.com', 'h', 'PRO', '2026-12-12')")
        )
    db.migrate()
    with engine.connect() as conn:
        row = conn.execute(text('SELECT username, password_hash, recovery_hash FROM "user"')).one()
    assert tuple(row) == ("ana@example.com", "h", "")
