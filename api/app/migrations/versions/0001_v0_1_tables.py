"""The v0.1 tables: users, decks and cards.

A database made by v0.1 already has these. app/db.py spots that and marks it as being at this
revision, so for those this never runs.

Revision: 0001
Follows: nothing (the first)
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("password_hash", sa.String(), nullable=False),
        # Names, not values: SQLAlchemy stores a Python enum by its member name.
        sa.Column("plan", sa.Enum("FREE", "PRO", name="plan"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_user_email", "user", ["email"], unique=True)
    op.create_table(
        "deck",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("user.id"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("description", sa.String(500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_deck_owner_id", "deck", ["owner_id"])
    op.create_table(
        "card",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("deck_id", sa.Integer(), sa.ForeignKey("deck.id"), nullable=False),
        sa.Column("front", sa.String(2000), nullable=False),
        sa.Column("back", sa.String(5000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_card_deck_id", "card", ["deck_id"])


def downgrade() -> None:
    op.drop_table("card")
    op.drop_table("deck")
    op.drop_table("user")
    sa.Enum(name="plan").drop(op.get_bind(), checkfirst=True)
