"""A rollback puts the version before back on a database that the new version changed. So a
migration may only add things that the version before can ignore."""

import ast
import asyncio
import os
import subprocess
import sys
import uuid
from pathlib import Path

import asyncpg
import pytest

from app.config import API_ROOT

MIGRATIONS = sorted((API_ROOT / "migrations/versions").glob("*.py"))
ADVICE = (
    "The version before must keep working after this migration, because a rollback brings it "
    "back. Split the change over two deploys: first add the new and stop using the old, and "
    "remove the old in a later deploy. If it is safe, say why in a comment in upgrade() that "
    "starts with '# rollback-safe:'. See README > Deploying > Database changes."
)
BREAKING = {
    "drop_table": "the version before still reads this table",
    "drop_column": "the version before still reads this column",
    "alter_column": "the version before may not cope with the changed column",
    "rename_table": "the version before looks for the old name",
    "create_unique_constraint": "the version before may save duplicates",
    "create_check_constraint": "the version before may save values this refuses",
    "execute": "nobody can tell what this SQL does to the version before",
    "get_bind": "nobody can tell what this SQL does to the version before",
    "batch_alter_table": "use the plain operations, so they can be checked",
}
# Written before the site first went live. Both only fill in columns they add.
CHECKED_BY_HAND = {"b3c1d2e4f5a6", "d5e3f4a6b7c8"}


def problems(source: str) -> list[str]:
    tree = ast.parse(source)
    upgrade = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "upgrade")
    lines = source.splitlines()[upgrade.lineno - 1 : upgrade.end_lineno]
    if any("# rollback-safe:" in line for line in lines):
        return []
    new_tables, found = set(), []
    for call in (node for node in ast.walk(upgrade) if isinstance(node, ast.Call)):
        name = call.func.attr if isinstance(call.func, ast.Attribute) else ""
        owner = call.func.value.id if name and isinstance(call.func.value, ast.Name) else ""
        if owner != "op":
            continue
        options = {keyword.arg: ast.unparse(keyword.value) for keyword in call.keywords}
        words = [arg.value if isinstance(arg, ast.Constant) else None for arg in call.args]
        if name == "create_table":
            new_tables.add(words[0])
        elif name in BREAKING:
            found.append(f"line {call.lineno}, {name}: {BREAKING[name]}")
        elif name == "create_index" and options.get("unique") == "True":
            if len(words) < 2 or words[1] not in new_tables:
                found.append(
                    f"line {call.lineno}, a unique index: {BREAKING['create_unique_constraint']}"
                )
        elif name == "add_column":
            column = ast.unparse(call)
            if "nullable=False" in column and "server_default" not in column:
                found.append(
                    f"line {call.lineno}, a required column without a server_default: "
                    "the version before can't add rows any more"
                )
    return found


@pytest.mark.parametrize("path", MIGRATIONS, ids=lambda path: path.stem[16:])
def test_the_version_before_survives(path: Path) -> None:
    if any(revision in path.name for revision in CHECKED_BY_HAND):
        return
    assert not (found := problems(path.read_text())), "\n".join([*found, ADVICE])


@pytest.mark.parametrize(
    ("line", "safe"),
    [
        ('op.drop_column("courses", "level")', False),
        ('op.alter_column("courses", "title", nullable=False)', False),
        ('op.execute("DELETE FROM courses")', False),
        ('op.add_column("courses", sa.Column("a", sa.Integer(), nullable=False))', False),
        ('op.create_index("ix", "courses", ["title"], unique=True)', False),
        ('op.add_column("courses", sa.Column("a", sa.Integer(), nullable=True))', True),
        (
            'op.add_column("c", sa.Column("a", sa.Integer(), nullable=False, server_default="0"))',
            True,
        ),
        ('op.create_index("ix", "courses", ["title"])', True),
        ('op.create_table("new", sa.Column("id", sa.Integer()))', True),
        ('op.drop_table("old")  # rollback-safe: unused since the last deploy', True),
    ],
)
def test_the_check_itself(line: str, safe: bool) -> None:
    source = f"def upgrade():\n    {line}\n\ndef downgrade():\n    op.drop_table('new')\n"
    assert (problems(source) == []) == safe


SERVER = os.environ.get("TEST_DATABASE_URL")


@pytest.mark.skipif(not SERVER, reason="TEST_DATABASE_URL is not set")
def test_an_older_version_starts_on_a_newer_database() -> None:
    name = f"rollback_{uuid.uuid4().hex[:8]}"
    url = SERVER.rsplit("/", 1)[0] + f"/{name}"

    def sql(target: str, statement: str) -> str | None:
        async def run() -> str | None:
            connection = await asyncpg.connect(target)
            try:
                return await connection.fetchval(statement)
            finally:
                await connection.close()

        return asyncio.run(run())

    def start_up(module: str, *words: str) -> subprocess.CompletedProcess:
        return subprocess.run(
            [sys.executable, "-m", module, *words],
            cwd=API_ROOT,
            env=os.environ | {"DATABASE_URL": url},
            capture_output=True,
            text=True,
        )

    sql(SERVER, f"CREATE DATABASE {name}")
    try:
        assert start_up("app.migrate").returncode == 0
        newest = sql(url, "SELECT version_num FROM alembic_version")
        assert any(newest in path.name for path in MIGRATIONS)

        # A newer version migrated the database, and then its deploy was taken back.
        sql(url, "UPDATE alembic_version SET version_num = 'fromthefuture'")
        older = start_up("app.migrate")
        assert older.returncode == 0, older.stderr
        assert "from a newer version" in older.stderr
        assert sql(url, "SELECT version_num FROM alembic_version") == "fromthefuture"
        # Someone running migrations by hand is still told about it.
        assert start_up("alembic", "upgrade", "head").returncode != 0
    finally:
        sql(SERVER, f"DROP DATABASE {name} WITH (FORCE)")
