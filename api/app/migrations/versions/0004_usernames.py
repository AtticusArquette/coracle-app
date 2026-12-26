"""Usernames instead of email addresses, and recovery codes.

Nobody is locked out: the address an account had becomes its username, until its owner picks
another in Settings.

Revision: 0004
Follows: 0003
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_index("ix_user_email", "user", if_exists=True)
    op.alter_column("user", "email", new_column_name="username")
    op.create_index("ix_user_username", "user", ["username"], unique=True)
    op.add_column(
        "user", sa.Column("recovery_hash", sa.String(64), nullable=False, server_default="")
    )


def downgrade() -> None:
    op.drop_column("user", "recovery_hash")
    op.drop_index("ix_user_username", "user")
    op.alter_column("user", "username", new_column_name="email")
    op.create_index("ix_user_email", "user", ["email"], unique=True)
