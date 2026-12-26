"""Display names, levels on cards, and master exam attempts.

Revision: 0003
Follows: 0002
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("name", sa.String(40), nullable=False, server_default=""))
    op.add_column("card", sa.Column("level", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("card", sa.Column("objective", sa.String(120), nullable=False, server_default=""))
    op.create_table(
        "examattempt",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("user.id"), nullable=False),
        sa.Column("slug", sa.String(60), nullable=False),
        sa.Column("right", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("seconds", sa.Integer(), nullable=False),
        sa.Column("by_level", sa.JSON(), nullable=False),
        sa.Column("taken_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_examattempt_user_id", "examattempt", ["user_id"])
    op.create_index("ix_examattempt_slug", "examattempt", ["slug"])


def downgrade() -> None:
    op.drop_table("examattempt")
    op.drop_column("card", "objective")
    op.drop_column("card", "level")
    op.drop_column("user", "name")
