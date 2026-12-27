#!/usr/bin/env python3
"""Checks that the live website and API do the basics. It only reads, except for one
sign-in with a made-up address that must be refused.

    python3 scripts/smoke.py --site https://… --api https://…
    python3 scripts/smoke.py --site https://… --api https://… --watch 15   (minutes)

Needs nothing but Python. Exits with 1 when something is wrong.
"""

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable

# A free host may take a minute to wake up.
WAKE_SECONDS = 120
PAUSE_SECONDS = 15
# While watching: this many bad rounds in a row are not a coincidence.
BAD_ROUNDS = 3
# More than this share of the API's answers being server errors counts as a bad round.
ERROR_PERCENT = 5


class Problem(Exception):
    pass


def ask(url: str, *, data: dict | None = None, timeout: float = 30) -> tuple[int, str]:
    body = None if data is None else json.dumps(data).encode()
    headers = {"User-Agent": "hawk-orbit-smoke-test", "Content-Type": "application/json"}
    request = urllib.request.Request(url, data=body, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, response.read().decode(errors="replace")
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode(errors="replace")
    except OSError as error:
        raise Problem(f"{url} can't be reached: {error}") from None


def expect(url: str, status: int, contains: str = "", **options) -> str:
    got, body = ask(url, **options)
    if got != status:
        raise Problem(f"{url} answered {got} instead of {status}")
    if contains not in body:
        raise Problem(f"{url} answered without {contains!r}")
    return body


def check_api(api: str, *, sign_in: bool = True) -> None:
    expect(f"{api}/health/ready", 200, '"ready"')
    for path in ("/courses", "/gallery/photos?limit=1", "/gallery/albums", "/team"):
        if not isinstance(json.loads(expect(f"{api}{path}", 200)), list):
            raise Problem(f"{api}{path} is not a list")
    expect(f"{api}/auth/me", 401)
    if not sign_in:  # checking a password is hard work for a small server
        return
    wrong = {"email": f"smoke-test-{time.time_ns()}@example.com", "password": "not-a-password"}
    expect(f"{api}/students/login", 401, data=wrong)


def check_errors(api: str) -> None:
    """The share of real visitors' requests that the API failed to answer lately."""
    report = json.loads(expect(f"{api}/health/errors", 200))
    if report["enough_traffic"] and report["server_errors_percent"] > ERROR_PERCENT:
        raise Problem(f"{report['server_errors_percent']}% of the API's answers are errors")


def check_site(site: str) -> None:
    expect(f"{site}/", 200, "Hawk Orbit")
    expect(f"{site}/hi", 200, 'lang="hi')
    expect(f"{site}/courses", 200, "Hawk Orbit")
    expect(f"{site}/admin/login", 200)
    # The website reaches the API too.
    expect(f"{site}/api/health", 200, '"ok"')


def wait_for(check: Callable[[], None], seconds: float = WAKE_SECONDS, pause: float = 5) -> None:
    """Try until it works, for a host that is still waking up."""
    end = time.monotonic() + seconds
    while True:
        try:
            return check()
        except Problem:
            if time.monotonic() >= end:
                raise
            time.sleep(pause)


def watch(check: Callable[[], None], minutes: float, pause: float = PAUSE_SECONDS) -> None:
    """Repeat the check. One bad moment is forgiven, several in a row are not."""
    end = time.monotonic() + minutes * 60
    bad = 0
    while time.monotonic() < end:
        try:
            check()
            bad = 0
        except Problem as problem:
            bad += 1
            print(f"  Bad round {bad} of {BAD_ROUNDS}: {problem}", flush=True)
            if bad >= BAD_ROUNDS:
                raise
        time.sleep(pause)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--site", help="the website's address")
    parser.add_argument("--api", help="the API's own address")
    parser.add_argument("--watch", type=float, default=0, metavar="MINUTES")
    options = parser.parse_args()
    if not (options.site or options.api):
        parser.error("give --site, --api or both")

    def check(sign_in: bool = False) -> None:
        if options.api:
            check_api(options.api.rstrip("/"), sign_in=sign_in)
            check_errors(options.api.rstrip("/"))
        if options.site:
            check_site(options.site.rstrip("/"))

    try:
        wait_for(lambda: check(sign_in=True))
        print("Everything answers as it should.", flush=True)
        if options.watch:
            watch(check, options.watch)
            print(f"Still fine after {options.watch:g} minutes.")
    except Problem as problem:
        print(f"FAILED: {problem}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
