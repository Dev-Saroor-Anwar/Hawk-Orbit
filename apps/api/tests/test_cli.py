"""The command that makes the first admin."""

import sys

import pytest

from app import cli


@pytest.fixture
def created(monkeypatch: pytest.MonkeyPatch) -> list[tuple]:
    calls: list[tuple] = []

    async def fake_create(*args) -> None:
        calls.append(args)

    def never_ask(_: str) -> str:
        raise AssertionError("asked for a password")

    monkeypatch.setattr(cli, "create_admin", fake_create)
    monkeypatch.setattr(cli.getpass, "getpass", never_ask)
    command = ["app.cli", "create-admin", "--email", "a@example.com", "--name", "A"]
    monkeypatch.setattr(sys, "argv", command)
    return calls


def test_password_from_the_environment(
    monkeypatch: pytest.MonkeyPatch, created: list[tuple]
) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "long-enough-password")
    cli.main()
    assert created == [("a@example.com", "A", "long-enough-password", None)]


def test_short_password_from_the_environment(
    monkeypatch: pytest.MonkeyPatch, created: list[tuple]
) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "short")
    with pytest.raises(SystemExit, match="at least"):
        cli.main()
    assert created == []


def test_asks_without_it(monkeypatch: pytest.MonkeyPatch, created: list[tuple]) -> None:
    monkeypatch.delenv("ADMIN_PASSWORD", raising=False)
    monkeypatch.setattr(cli.getpass, "getpass", lambda _: "typed-password")
    cli.main()
    assert created[0][2] == "typed-password"
