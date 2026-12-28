"""Settings, read from environment variables (and .env in development).

pydantic-settings matches each field to an env var of the same name, case-insensitive,
and converts the type: FREE_MAX_DECKS=3 arrives as the int 3.
"""

import os
from functools import lru_cache
from typing import Literal, Self

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # postgresql+psycopg://user:pass@db:5432/coracle in Docker; sqlite in tests.
    database_url: str = "sqlite:///./coracle.db"

    # Signs the login tokens. Anyone with it can log in as anyone, so it has no default
    # and must be long: generate one with `openssl rand -hex 32`.
    secret_key: str = Field(min_length=32)
    token_minutes: int = 60 * 24  # how long a login lasts

    # personal: my own copy, every account has everything (Pro) and no limits.
    # commercial: accounts start on Free, with the limits below.
    edition: Literal["personal", "commercial"] = "personal"

    # Free-tier limits (app/plans.py), used by the commercial edition only. Pro has none.
    free_max_decks: int = 3
    free_max_cards_per_deck: int = 100

    # ---- On the public internet (app/guardrails.py) ----
    # On by itself on Railway, which sets RAILWAY_ENVIRONMENT_NAME in every container.
    public: bool = Field(default_factory=lambda: "RAILWAY_ENVIRONMENT_NAME" in os.environ)
    # When public, nobody can sign up unless you set an invite code, or open it to everyone.
    signup_code: str = ""
    signups_open: bool = False
    # When public, ceilings that keep one person, or a crowd, from filling the database.
    max_accounts: int = 50
    max_guests: int = 100  # people who pressed Skip login, on top of the accounts
    max_decks_each: int = 50
    max_cards_each: int = 5000
    max_cards_guest: int = 1500  # room for the whole library, and some of their own
    # Keep no database connections open between requests, so Railway can put the API to sleep.
    sleeps_when_idle: bool = False
    # Library decks to leave out for everyone, by slug: "python,go"
    library_hidden: str = ""
    # Opens the Hidden Booty deck. With a key set, the library shows a padlocked map until you type
    # it. On a public server with no key, the deck isn't shown at all.
    booty_key: str = ""

    @field_validator("database_url")
    @classmethod
    def _use_psycopg(cls, url: str) -> str:
        # Hosts hand out postgres://... or postgresql://..., which SQLAlchemy takes to mean an
        # older driver. Name the one we install.
        scheme, separator, rest = url.partition("://")
        return f"postgresql+psycopg://{rest}" if scheme in ("postgres", "postgresql") else url

    @model_validator(mode="after")
    def _safe_to_be_public(self) -> Self:
        if self.public and self.signup_code and len(self.signup_code) < 12:
            raise ValueError("SIGNUP_CODE must be 12 characters or more on a public server")
        if self.public and self.booty_key and len(self.booty_key) < 12:
            raise ValueError("BOOTY_KEY must be 12 characters or more on a public server")
        return self


@lru_cache
def get_settings() -> Settings:
    # lru_cache: read the environment once, then hand back the same object every time.
    return Settings()  # secret_key comes from the environment (no default on purpose)
