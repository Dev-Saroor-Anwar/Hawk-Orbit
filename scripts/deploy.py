#!/usr/bin/env python3
"""Puts one commit live and takes it back by itself if it doesn't work.

    1. Note what is live now.
    2. Deploy the API, and check it while the old website still uses it.
    3. Deploy the website, already built in apps/web/.open-next, and check both.
    4. Watch both for a while: do they answer, and do real visitors get errors?
    5. If anything is wrong, bring back the website, then the API, and check again.

Run by .github/workflows/deploy.yml, which sets these:
    COMMIT, API_URL, SITE_URL, RENDER_SERVICE_ID, RENDER_API_KEY, WATCH_MINUTES,
    and for wrangler CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.

The database is never taken back. Its changes must suit the version before too; the tests
check that (apps/api/tests/test_migrations.py).
"""

import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import smoke
from smoke import Problem

WEB = Path(__file__).resolve().parent.parent / "apps/web"
RENDER = os.environ.get("RENDER_API_URL", "https://api.render.com/v1")
POLL_SECONDS = float(os.environ.get("POLL_SECONDS", "10"))
DEPLOY_MINUTES = 30
UNDERWAY = {
    "created",
    "queued",
    "build_in_progress",
    "pre_deploy_in_progress",
    "update_in_progress",
}


def say(text: str) -> None:
    print(text, flush=True)


@dataclass
class Release:
    """One deploy of the API that worked."""

    deploy_id: str
    commit: str | None


class Api:
    """The API's service on Render."""

    def __init__(self, service: str, key: str) -> None:
        self.base = f"{RENDER}/services/{service}"
        self.key = key

    def _call(self, path: str, body: dict | None = None) -> object:
        request = urllib.request.Request(
            self.base + path,
            data=None if body is None else json.dumps(body).encode(),
            headers={
                "Authorization": f"Bearer {self.key}",
                "Accept": "application/json",
                "Content-Type": "application/json",
            },
        )
        # Reading can be repeated. A deploy is only ever asked for once.
        for left in range(4 if body is None else 0, -1, -1):
            try:
                with urllib.request.urlopen(request, timeout=30) as response:
                    return json.loads(response.read() or "null")
            except urllib.error.HTTPError as error:
                if error.code < 500 and error.code != 429 or not left:
                    raise Problem(f"Render answered {error.code} to {path}") from None
            except OSError as error:
                if not left:
                    raise Problem(f"Render can't be reached: {error}") from None
            time.sleep(POLL_SECONDS)
        raise AssertionError

    def _deploys(self) -> list[dict]:
        return [item["deploy"] for item in self._call("/deploys?limit=20")]

    def live(self) -> Release | None:
        for deploy in self._deploys():
            if deploy["status"] == "live":
                return Release(deploy["id"], (deploy.get("commit") or {}).get("id"))
        return None

    def _finish(self, started: object) -> None:
        # Render answers without a body when the deploy has to wait for another.
        deploy_id = started["id"] if isinstance(started, dict) and "id" in started else None
        if deploy_id is None:
            deploy_id = self._deploys()[0]["id"]
        end = time.monotonic() + DEPLOY_MINUTES * 60
        while time.monotonic() < end:
            status = self._call(f"/deploys/{deploy_id}")["status"]
            if status == "live":
                return
            if status not in UNDERWAY:
                raise Problem(f"Render's deploy ended as {status}")
            time.sleep(POLL_SECONDS)
        raise Problem(f"Render's deploy took over {DEPLOY_MINUTES} minutes")

    def deploy(self, commit: str) -> None:
        self._finish(self._call("/deploys", {"commitId": commit}))

    def restore(self, release: Release) -> None:
        try:
            self._finish(self._call("/rollback", {"deployId": release.deploy_id}))
        except Problem as problem:
            # The free plan throws a build away after 7 days. Then build it again.
            if release.commit is None:
                raise
            say(f"  No quick rollback ({problem}). Building the old version again.")
            self.deploy(release.commit)


# What wrangler says before the website's first deploy.
NEVER_DEPLOYED = ("has no deployments", "does not exist on your account")


class Site:
    """The website's Worker on Cloudflare."""

    def _run(self, *command: str) -> str:
        result = subprocess.run(
            [*os.environ.get("WEB_RUNNER", "pnpm exec").split(), *command],
            cwd=WEB,
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            raise Problem(f"{' '.join(command[:2])} failed: {result.stdout}{result.stderr}")
        return result.stdout

    def live(self) -> str | None:
        """The id of the version all visitors get, or None before the first deploy."""
        try:
            answer = self._run("wrangler", "deployments", "status", "--json")
        except Problem as problem:
            # Any other error means nobody knows what to go back to, so don't start.
            if any(words in str(problem) for words in NEVER_DEPLOYED):
                return None
            raise
        status = json.loads(answer[answer.index("{") :])
        versions = sorted(status["versions"], key=lambda version: -version["percentage"])
        return versions[0]["version_id"]

    def deploy(self) -> None:
        say(self._run("opennextjs-cloudflare", "deploy"))

    def restore(self, version: str) -> None:
        reason = "The new version failed its checks"
        self._run("wrangler", "rollback", version, "--yes", "--message", reason)


def run() -> int:
    env = os.environ
    commit, api_url, site_url = (
        env["COMMIT"],
        env["API_URL"].rstrip("/"),
        env["SITE_URL"].rstrip("/"),
    )
    api, site = Api(env["RENDER_SERVICE_ID"], env["RENDER_API_KEY"]), Site()
    minutes = float(env.get("WATCH_MINUTES") or 15)

    def check_api(sign_in: bool = True) -> None:
        smoke.check_api(api_url, sign_in=sign_in)
        smoke.check_errors(api_url)

    def check_all(sign_in: bool = True) -> None:
        check_api(sign_in)
        smoke.check_site(site_url)

    try:
        old_api, old_site = api.live(), site.live()
    except Problem as problem:
        say(f"Nothing was deployed: {problem}")
        return 1
    say(f"Live now: API {old_api.commit if old_api else 'none'}, website {old_site or 'none'}.")

    api_changed = site_changed = False
    try:
        say(f"Deploying the API at {commit}.")
        api.deploy(commit)
        api_changed = True
        smoke.wait_for(check_api, pause=POLL_SECONDS)
        say("The API works. Deploying the website.")
        site_changed = True
        site.deploy()
        smoke.wait_for(check_all, pause=POLL_SECONDS)
        say(f"The website works. Watching both for {minutes:g} minutes.")
        smoke.watch(
            lambda: check_all(sign_in=False),
            minutes,
            pause=min(smoke.PAUSE_SECONDS, POLL_SECONDS * 1.5),
        )
    except Exception as problem:  # whatever went wrong, the old version has to come back
        say(f"FAILED: {problem if isinstance(problem, Problem) else repr(problem)}")
    else:
        say("Done. The new version stays.")
        return 0

    restored = True
    if not api_changed:
        say("Render keeps the old API running when a deploy fails, so nothing has to come back.")
    for changed, name, part, old in (
        (site_changed, "website", site, old_site),
        (api_changed, "API", api, old_api),
    ):
        if not changed:
            continue
        if old is None:
            say(f"This was the {name}'s first deploy, so there is no older version to bring back.")
            restored = False
            continue
        say(f"Bringing back the old {name}.")
        try:
            part.restore(old)
        except Exception as problem:
            say(f"  That failed too: {problem!r}")
            restored = False
    if restored and (api_changed or site_changed):
        try:
            smoke.wait_for(
                lambda: (smoke.check_api(api_url), smoke.check_site(site_url)), pause=POLL_SECONDS
            )
            say("The old version is live again and works.")
        except Problem as problem:
            say(f"The old version is back but doesn't work either: {problem}")
            restored = False
    if not restored:
        say("SOMEONE HAS TO LOOK AT THIS NOW. See README > Deploying > When a rollback fails.")
    return 1


if __name__ == "__main__":
    sys.exit(run())
