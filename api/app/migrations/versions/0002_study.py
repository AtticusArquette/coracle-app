"""Everything studying needs: scheduling, review history, settings, typed cards, keys.

New columns on tables that already hold rows need a server_default: it is the value the
existing rows get. Without one, Postgres refuses a NOT NULL column.

Revision: 0002
Follows: 0001
"""

from typing import Any

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def _text(name: str, length: int) -> sa.Column[Any]:
    return sa.Column(name, sa.String(length), nullable=False, server_default="")


def _zero(name: str) -> sa.Column[Any]:
    return sa.Column(name, sa.Integer(), nullable=False, server_default="0")


def _columns() -> dict[str, list[sa.Column[Any]]]:
    return {
        "user": [
            _zero("token_version"),
            sa.Column("onboarded", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("timezone", sa.String(64), nullable=False, server_default="Europe/London"),
            sa.Column("new_per_day", sa.Integer(), nullable=False, server_default="20"),
            sa.Column("scheduler", sa.String(10), nullable=False, server_default="fsrs"),
            sa.Column("desired_retention", sa.Float(), nullable=False, server_default="0.9"),
        ],
        "deck": [
            _text("language", 20),
            _text("library_slug", 60),
        ],
        "card": [
            _text("tag", 100),
            _text("answers", 2000),
            _text("check_mode", 5),
            sa.Column("suspended", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("state", sa.String(10), nullable=False, server_default="new"),
            sa.Column("due", sa.DateTime(timezone=True)),
            sa.Column("last_review", sa.DateTime(timezone=True)),
            sa.Column("interval_days", sa.Float(), nullable=False, server_default="0"),
            _zero("reps"),
            _zero("lapses"),
            sa.Column("ease", sa.Float(), nullable=False, server_default="2.5"),
            sa.Column("step", sa.Integer()),
            sa.Column("stability", sa.Float()),
            sa.Column("difficulty", sa.Float()),
            _text("source_key", 64),
            _text("source_hash", 64),
        ],
    }


def upgrade() -> None:
    for table, columns in _columns().items():
        for column in columns:
            op.add_column(table, column)
    for name in ("tag", "due", "source_key"):
        op.create_index(f"ix_card_{name}", "card", [name])

    op.create_table(
        "reviewlog",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id"), nullable=False),
        sa.Column("card_id", sa.Integer(), sa.ForeignKey("card.id")),
        sa.Column("deck_id", sa.Integer(), sa.ForeignKey("deck.id")),
        sa.Column("grade", sa.Integer(), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False),
        sa.Column("state_before", sa.String(10), nullable=False),
        sa.Column("before", sa.JSON(), nullable=False),
    )
    for name in ("user_id", "card_id", "deck_id", "reviewed_at"):
        op.create_index(f"ix_reviewlog_{name}", "reviewlog", [name])

    op.create_table(
        "apikey",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id"), nullable=False),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("prefix", sa.String(16), nullable=False),
        sa.Column("key_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_used_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_apikey_user_id", "apikey", ["user_id"])
    op.create_index("ix_apikey_key_hash", "apikey", ["key_hash"], unique=True)


def downgrade() -> None:
    op.drop_table("apikey")
    op.drop_table("reviewlog")
    for name in ("tag", "due", "source_key"):
        op.drop_index(f"ix_card_{name}", "card")
    for table, columns in _columns().items():
        with op.batch_alter_table(table) as batch:
            for column in columns:
                batch.drop_column(column.name)
