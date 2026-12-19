"""Admin command line tools.

Create the first admin account:

    uv run python -m app.cli create-admin --email you@example.com --name "Your Name"
"""

import argparse
import asyncio
import getpass
import sys

from sqlalchemy import func, select

from app.db import SessionLocal, engine
from app.models import AdminUser
from app.security import hash_password


async def create_admin(email: str, name: str, password: str) -> None:
    async with SessionLocal() as session:
        existing = await session.scalar(
            select(AdminUser).where(func.lower(AdminUser.email) == email.lower())
        )
        if existing:
            existing.password_hash = hash_password(password)
            existing.name = name
            existing.is_active = True
            action = "Updated"
        else:
            session.add(AdminUser(email=email, name=name, password_hash=hash_password(password)))
            action = "Created"
        await session.commit()
    await engine.dispose()
    print(f"{action} admin {email}")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    create = sub.add_parser("create-admin", help="Create an admin or reset their password")
    create.add_argument("--email", required=True)
    create.add_argument("--name", required=True)
    args = parser.parse_args()

    if args.command == "create-admin":
        password = getpass.getpass("Password (at least 10 characters): ")
        if len(password) < 10:
            sys.exit("Password must be at least 10 characters.")
        if getpass.getpass("Repeat password: ") != password:
            sys.exit("Passwords do not match.")
        asyncio.run(create_admin(args.email, args.name, password))


if __name__ == "__main__":
    main()
