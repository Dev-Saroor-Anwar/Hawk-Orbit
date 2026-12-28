#!/usr/bin/env python3
"""Backs up the live database: dumps it, proves the dump restores, encrypts it, and keeps
it in a private bucket. Old backups are pruned: the last 30 days, plus the first backup
of each of the last 12 months. Run by .github/workflows/backup.yml every night.

Needs pg_dump, pg_restore and psql (the same major version as the database or newer), gpg
and the AWS command line, all on GitHub's runners. Settings come from the environment:

    DATABASE_URL          the database to back up (Neon's direct connection string)
    RESTORE_DATABASE_URL  an empty database to test the restore in (thrown away after)
    BACKUP_PASSPHRASE     encrypts the backup; keep a copy somewhere safe, offline
    BACKUP_BUCKET         a private bucket, such as hawk-orbit-backups
    BACKUP_S3_ENDPOINT    such as https://s3.us-west-004.backblazeb2.com
    BACKUP_S3_REGION      such as us-west-004; read from a Backblaze endpoint when not set
    AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY   a key for that bucket only

It never prints what is in the database, only table and row counts, because GitHub shows
a public repository's logs to anyone.
"""

import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

PREFIX = "database/"
NAME = re.compile(r"^database/hawk-orbit-(\d{4}-\d{2}-\d{2})\.dump\.gpg$")
KEEP_DAYS = 30
KEEP_MONTHS = 12
# A restored backup with fewer tables than this is broken, whatever pg_restore said.
MIN_TABLES = 10


class Problem(Exception):
    pass


def libpq_url(url: str) -> str:
    """The API's address for the database, in the form pg_dump understands."""
    url = re.sub(r"^postgres(ql)?\+\w+://", "postgresql://", url)
    return url.replace("?ssl=require", "?sslmode=require").replace(
        "&ssl=require", "&sslmode=require"
    )


def object_name(day: dt.date) -> str:
    return f"{PREFIX}hawk-orbit-{day.isoformat()}.dump.gpg"


def to_delete(names: list[str], today: dt.date) -> list[str]:
    """The backups to remove: anything older than KEEP_DAYS, except the earliest backup of
    each of the last KEEP_MONTHS months. Files that aren't backups are never touched."""
    days = {}
    for name in names:
        match = NAME.match(name)
        if match:
            days[name] = dt.date.fromisoformat(match.group(1))
    first_of_month: dict[tuple[int, int], str] = {}
    for name, day in sorted(days.items(), key=lambda item: item[1]):
        first_of_month.setdefault((day.year, day.month), name)
    months = []
    year, month = today.year, today.month
    for _ in range(KEEP_MONTHS):
        months.append((year, month))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    keep_monthly = {first_of_month[m] for m in months if m in first_of_month}
    cutoff = today - dt.timedelta(days=KEEP_DAYS)
    return sorted(name for name, day in days.items() if day < cutoff and name not in keep_monthly)


def first_error(stderr: str) -> str:
    """The line that says what went wrong. Context lines are left out: for a failed COPY
    they can quote a row of data."""
    lines = [line.strip() for line in stderr.splitlines() if line.strip()]
    for line in lines:
        if "error" in line.lower() and not line.startswith(("CONTEXT", "DETAIL", "Command was")):
            return line[:300]
    return (lines[-1] if lines else "no message")[:300]


def run(*args: str, stdin: bytes | None = None, quiet: bool = False) -> str:
    """Run a command. Its output is returned, never printed, and of its error messages
    only the one that says what went wrong is shown, never data."""
    result = subprocess.run(args, input=stdin, capture_output=True, check=False)
    if result.returncode != 0:
        raise Problem(f"{args[0]} failed: {first_error(result.stderr.decode(errors='replace'))}")
    return "" if quiet else result.stdout.decode(errors="replace")


def region_of(endpoint: str, region: str = "") -> str:
    """us-west-004 from https://s3.us-west-004.backblazeb2.com, unless one is given."""
    if region:
        return region
    match = re.match(r"https://s3\.([a-z0-9-]+)\.backblazeb2\.com", endpoint)
    return match.group(1) if match else ""


def s3(*args: str) -> str:
    endpoint = os.environ["BACKUP_S3_ENDPOINT"]
    region = region_of(endpoint, os.environ.get("BACKUP_S3_REGION", ""))
    return run("aws", "--endpoint-url", endpoint, "--region", region, *args)


def dump(url: str, target: Path) -> None:
    run("pg_dump", "--format=custom", "--no-owner", "--no-privileges", "--file", str(target), url)
    if target.stat().st_size == 0:
        raise Problem("pg_dump wrote an empty file")


def test_restore(source: Path, url: str) -> tuple[int, int]:
    """Restore into the empty test database and count what came back."""
    run(
        "pg_restore",
        "--no-owner",
        "--no-privileges",
        "--exit-on-error",
        "--dbname",
        url,
        str(source),
    )
    tables = int(
        run(
            "psql",
            url,
            "--tuples-only",
            "--no-align",
            "--command",
            "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'",
        ).strip()
    )
    if tables < MIN_TABLES:
        raise Problem(f"the restored backup has only {tables} tables")
    version = run(
        "psql",
        url,
        "--tuples-only",
        "--no-align",
        "--command",
        "SELECT count(*) FROM alembic_version",
    ).strip()
    if version != "1":
        raise Problem("the restored backup has no database version")
    rows = int(
        run(
            "psql",
            url,
            "--tuples-only",
            "--no-align",
            "--command",
            "SELECT coalesce(sum(n_live_tup), 0) FROM pg_stat_user_tables",
        ).strip()
        or 0
    )
    return tables, rows


def encrypt(source: Path, target: Path, passphrase: str) -> None:
    run(
        "gpg",
        "--batch",
        "--yes",
        "--quiet",
        "--pinentry-mode",
        "loopback",
        "--passphrase-fd",
        "0",
        "--symmetric",
        "--cipher-algo",
        "AES256",
        "--output",
        str(target),
        str(source),
        stdin=passphrase.encode(),
        quiet=True,
    )


def main() -> int:
    for name in (
        "DATABASE_URL",
        "RESTORE_DATABASE_URL",
        "BACKUP_PASSPHRASE",
        "BACKUP_BUCKET",
        "BACKUP_S3_ENDPOINT",
    ):
        if not os.environ.get(name):
            print(f"Missing setting: {name}. See README > Backups.")
            return 1
    if not region_of(os.environ["BACKUP_S3_ENDPOINT"], os.environ.get("BACKUP_S3_REGION", "")):
        print("Missing setting: BACKUP_S3_REGION (needed for a non-Backblaze endpoint).")
        return 1
    if len(os.environ["BACKUP_PASSPHRASE"]) < 20:
        print("BACKUP_PASSPHRASE is too short: use at least 20 characters.")
        return 1
    bucket = os.environ["BACKUP_BUCKET"]
    today = dt.datetime.now(dt.UTC).date()
    try:
        with tempfile.TemporaryDirectory() as folder:
            plain, locked = Path(folder, "backup.dump"), Path(folder, "backup.dump.gpg")
            print("Dumping the database…", flush=True)
            dump(libpq_url(os.environ["DATABASE_URL"]), plain)
            print("Restoring it into an empty database to check it…", flush=True)
            tables, rows = test_restore(plain, os.environ["RESTORE_DATABASE_URL"])
            print(f"  Restored {tables} tables and about {rows} rows.")
            encrypt(plain, locked, os.environ["BACKUP_PASSPHRASE"])
            plain.unlink()
            size_mb = locked.stat().st_size / 1_000_000
            target = f"s3://{bucket}/{object_name(today)}"
            print(f"Uploading {size_mb:.1f} MB…", flush=True)
            s3("s3", "cp", "--only-show-errors", str(locked), target)
        listing = json.loads(
            s3(
                "s3api",
                "list-objects-v2",
                "--bucket",
                bucket,
                "--prefix",
                PREFIX,
                "--output",
                "json",
            )
            or "{}"
        )
        names = [item["Key"] for item in listing.get("Contents", [])]
        if object_name(today) not in names:
            raise Problem("the backup isn't in the bucket after uploading it")
        for name in to_delete(names, today):
            s3("s3", "rm", "--only-show-errors", f"s3://{bucket}/{name}")
            print(f"  Removed the old backup {name.removeprefix(PREFIX)}")
        print(f"Done. {len(names)} backups were in the bucket before pruning.")
    except Problem as problem:
        print(f"BACKUP FAILED: {problem}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
