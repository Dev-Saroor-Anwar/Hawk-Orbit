"""Admin command line tools.

Create the first admin account:

    uv run python -m app.cli create-admin --email you@example.com --name "Your Name"

It asks for the password, or takes it from ADMIN_PASSWORD where nobody can type, such as a workflow.
"""

import argparse
import asyncio
import getpass
import os
import sys

from app.constants import ADMIN_ROLES, MIN_PASSWORD_LENGTH
from app.database import SessionLocal, engine
from app.services.auth import create_or_update_admin


async def create_admin(email: str, name: str, password: str, role: str | None = None) -> None:
    async with SessionLocal() as session:
        created = await create_or_update_admin(session, email, name, password, role)
    await engine.dispose()
    print(f"{'Created' if created else 'Updated'} admin {email}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("create-admin", help="Create an admin, or let one back in")
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    create.add_argument(
        "--role", choices=ADMIN_ROLES, help="owner for a new admin, unchanged for an existing one"
    )
    args = parser.parse_args()

    if args.command == "create-admin":
        given = os.environ.get("ADMIN_PASSWORD")
        password = given or getpass.getpass(
            f"Password (at least {MIN_PASSWORD_LENGTH} characters): "
        )
        if len(password) < MIN_PASSWORD_LENGTH:
            sys.exit(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
        if not given and getpass.getpass("Repeat password: ") != password:
            sys.exit("Passwords do not match.")
        asyncio.run(create_admin(args.email, args.name, password, args.role))


if __name__ == "__main__":
    main()
