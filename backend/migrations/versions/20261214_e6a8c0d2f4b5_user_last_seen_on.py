"""user last seen on

The last day each account used the app, to tell active accounts from abandoned ones. Null for
everyone at first: past visits were never recorded.

Revision ID: e6a8c0d2f4b5
Revises: d5f7b9c1e3a4
Create Date: 2026-12-14 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e6a8c0d2f4b5"
down_revision: str | Sequence[str] | None = "d5f7b9c1e3a4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("last_seen_on", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "last_seen_on")
