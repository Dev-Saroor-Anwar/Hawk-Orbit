"""Brings the database up to date before the API starts:

    uv run python -m app.migrate

After a rollback, the database was already changed by the newer version. Its changes suit
this version too (tests/test_migrations.py), so they stay, and this version just starts.
"""

import logging

from alembic import command
from alembic.config import Config

from app.config import API_ROOT


def main(config: Config | None = None) -> None:
    config = config or Config(API_ROOT / "alembic.ini")
    config.attributes["newer_database_is_fine"] = True
    command.upgrade(config, "head")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
