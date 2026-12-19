"""Admin command line tools.

Create the first admin account:

    uv run python -m app.cli create-admin --email you@example.com --name "Your Name"
"""

import argparse
import asyncio
import getpass
import sys

from app.constants import MIN_PASSWORD_LENGTH
from app.database import SessionLocal, engine
from app.services.auth import create_or_update_admin


async def create_admin(email: str, name: str, password: str) -> None:
    async with SessionLocal() as session:
        created = await create_or_update_admin(session, email, name, password)
    await engine.dispose()
    print(f"{'Created' if created else 'Updated'} admin {email}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("create-admin", help="Create an admin or reset their password")
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    args = parser.parse_args()

    if args.command == "create-admin":
        password = getpass.getpass(f"Password (at least {MIN_PASSWORD_LENGTH} characters): ")
        if len(password) < MIN_PASSWORD_LENGTH:
            sys.exit(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
        if getpass.getpass("Repeat password: ") != password:
            sys.exit("Passwords do not match.")
        asyncio.run(create_admin(args.email, args.name, password))


if __name__ == "__main__":
    main()
