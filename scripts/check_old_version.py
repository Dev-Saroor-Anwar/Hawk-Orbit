#!/usr/bin/env python3
"""Checks that the version before still works on a database that this version migrated,
because that is what a rollback leaves behind.

    python3 scripts/check_old_version.py OLD_CHECKOUT postgresql://…/empty_database

The old version fills the database, this version migrates it, and the old version is used
again: signing up and in, a course, a visit, an application and the admin's lists.
"""

import http.cookiejar
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
PORT = 8099
PASSWORD = "only-for-this-check"
LESSON = {"title": "Lesson", "video_url": "https://youtu.be/dQw4w9WgXcQ"}
ADD_ADMIN = f"""
import asyncio
from app.cli import create_admin
asyncio.run(create_admin("admin@example.com", "Admin", "{PASSWORD}"))
"""


class Visitor:
    def __init__(self) -> None:
        cookies = urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), cookies)

    def ask(self, path: str, data: dict | None = None, *, form: bool = False) -> object:
        body, headers = None, {}
        if data is not None:
            body = (urllib.parse.urlencode(data) if form else json.dumps(data)).encode()
            kind = "x-www-form-urlencoded" if form else "json"
            headers["Content-Type"] = f"application/{kind}"
        request = urllib.request.Request(f"http://127.0.0.1:{PORT}{path}", body, headers)
        try:
            with self.opener.open(request, timeout=30) as response:
                return json.loads(response.read() or "null")
        except urllib.error.HTTPError as error:
            sys.exit(f"FAILED: {path} answered {error.code}: {error.read().decode()[:500]}")


def use(turn: str) -> None:
    """What visitors, students and admins do most. Every answer must be a good one."""
    admin, student = Visitor(), Visitor()
    admin.ask("/auth/login", {"email": "admin@example.com", "password": PASSWORD})
    course = admin.ask(
        "/admin/courses", {"title": f"Course {turn}", "is_published": "true"}, form=True
    )
    admin.ask(f"/admin/courses/{course['id']}/lessons", LESSON, form=True)

    account = {"email": f"{turn}@example.com", "password": PASSWORD}
    student.ask("/students/signup", account | {"name": "Student", "under_18": False})
    student.ask("/students/login", account)
    student.ask(f"/learn/courses/{course['slug']}/enroll", {})
    if not any(mine["course"]["slug"] == course["slug"] for mine in student.ask("/learn/courses")):
        sys.exit("FAILED: the course is missing from the student's courses")
    student.ask("/learn/certificates")

    visitor = Visitor()
    visitor.ask("/visits", {"path": "/courses"})
    for path in ("/courses", f"/courses/{course['slug']}", "/gallery/photos", "/gallery/albums"):
        visitor.ask(path)
    visitor.ask("/team")
    for path in ("courses", "applications", "payments", "visits?days=30"):
        admin.ask(f"/admin/{path}")


def main() -> None:
    old, url = Path(sys.argv[1]).resolve() / "apps/api", sys.argv[2]
    env = os.environ | {"DATABASE_URL": url, "REDIS_URL": "", "ENVIRONMENT": "development"}
    env.pop("VIRTUAL_ENV", None)

    def run(folder: Path, *command: str) -> None:
        subprocess.run(["uv", "run", *command], cwd=folder, env=env, check=True)

    def try_old(turn: str) -> None:
        address = ["--host", "127.0.0.1", "--port", str(PORT)]
        # No start.sh, so this really is the old code on whatever is in the database.
        server = subprocess.Popen(
            ["uv", "run", "uvicorn", "app.main:app", *address, "--log-level", "warning"],
            cwd=old,
            env=env,
        )
        try:
            for _ in range(60):
                try:
                    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
                        f"http://127.0.0.1:{PORT}/health", timeout=2
                    )
                    break
                except OSError:
                    if server.poll() is not None:
                        sys.exit("FAILED: the old version doesn't start")
                    time.sleep(0.5)
            use(turn)
        finally:
            server.terminate()
            server.wait(30)

    run(old, "alembic", "upgrade", "head")
    run(old, "python", "-c", ADD_ADMIN)
    try_old("before")
    print("The old version works on its own database. Migrating it.", flush=True)
    run(HERE / "apps/api", "python", "-m", "app.migrate")
    try_old("after")
    print("The old version still works after this version's migrations.")


if __name__ == "__main__":
    main()
