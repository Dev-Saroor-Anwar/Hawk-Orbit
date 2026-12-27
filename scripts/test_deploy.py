"""Runs deploy.py against stand-ins for Render, Cloudflare and the live site.

python3 -m unittest discover scripts
"""

import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Stands in for "pnpm exec": wrangler and opennextjs-cloudflare.
FAKE_WEB = """
import json, sys, urllib.request
world, *words = sys.argv[1:]
body = json.dumps(words).encode()
answer = urllib.request.urlopen(urllib.request.Request(world + "/cloudflare", data=body))
print(answer.read().decode())
sys.exit(1 if answer.status == 202 else 0)
"""


class World:
    """What is live, and which versions are broken."""

    def __init__(self, **broken: object) -> None:
        self.deploys = [
            {"id": "dep-old", "status": "live", "commit": {"id": "old"}},
        ]
        self.site = "site-old"
        self.broken = broken
        self.log: list[str] = []
        self.rounds = 0

    @property
    def api(self) -> str:
        return next(d["commit"]["id"] for d in self.deploys if d["status"] == "live")

    def start(self, commit: str) -> dict:
        ends_as = "build_failed" if self.broken.get("build") and commit == "new" else "live"
        deploy = {"id": f"dep-{len(self.deploys)}", "status": "build_in_progress"}
        deploy |= {"commit": {"id": commit}, "ends_as": ends_as}
        self.deploys.insert(0, deploy)
        return deploy

    def render(self, method: str, path: str, body: dict) -> tuple[int, object]:
        if method == "POST" and path == "/deploys":
            self.log.append(f"api deploy {body['commitId']}")
            return 201, self.start(body["commitId"])
        if method == "POST" and path == "/rollback":
            self.log.append(f"api rollback {body['deployId']}")
            if self.broken.get("rollback"):
                return 400, {}
            old = next(d for d in self.deploys if d["id"] == body["deployId"])
            return 201, self.start(old["commit"]["id"])
        if path.startswith("/deploys?"):
            return 200, [{"deploy": deploy, "cursor": "x"} for deploy in self.deploys]
        deploy = next(d for d in self.deploys if path == f"/deploys/{d['id']}")
        answer = dict(deploy)
        if "ends_as" in deploy:  # finished by the next time someone asks
            if deploy["ends_as"] == "live":
                for other in self.deploys:
                    if other["status"] == "live":
                        other["status"] = "deactivated"
            deploy["status"] = deploy.pop("ends_as")
        return 200, answer

    def cloudflare(self, words: list[str]) -> tuple[int, object]:
        if words[:2] == ["wrangler", "deployments"]:
            if "site_status" in self.broken:
                return 202, self.broken["site_status"]
            return 200, {"versions": [{"version_id": self.site, "percentage": 100}]}
        if words[:2] == ["wrangler", "rollback"]:
            self.log.append(f"site rollback {words[2]}")
            self.site = words[2]
            return 200, ""
        self.log.append("site deploy")
        if self.broken.get("site_deploy"):
            return 202, "failed"
        self.site = "site-new"
        return 200, ""

    def live_api(self, path: str) -> tuple[int, object]:
        if path == "/health/errors":
            self.rounds += self.site == "site-new"
            late = self.broken.get("errors") and self.api == "new" and self.rounds > 3
            return 200, {"server_errors_percent": 40.0 if late else 0.0, "enough_traffic": True}
        if self.broken.get("api") and self.api == "new":
            return 500, {}
        if path in ("/students/login", "/auth/me"):
            return 401, {}
        return 200, {"status": "ready"} if path.startswith("/health") else []

    def live_site(self, path: str) -> tuple[int, object]:
        if self.broken.get("site") and self.site == "site-new":
            return 500, "broken"
        if path == "/api/health":
            return 200, {"status": "ok"}
        return 200, '<html lang="hi-IN">Hawk Orbit</html>'


class DeployTest(unittest.TestCase):
    def deploy(self, world: World) -> tuple[int, str]:
        class Handler(BaseHTTPRequestHandler):
            def handle_any(self) -> None:
                raw = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                body = json.loads(raw or "{}")
                if self.path.startswith("/render/services/srv-1"):
                    path = self.path.removeprefix("/render/services/srv-1")
                    status, answer = world.render(self.command, path, body)
                elif self.path == "/cloudflare":
                    status, answer = world.cloudflare(body)
                elif self.path.startswith("/live-api"):
                    status, answer = world.live_api(
                        self.path.removeprefix("/live-api").split("?")[0]
                    )
                else:
                    status, answer = world.live_site(self.path)
                data = (answer if isinstance(answer, str) else json.dumps(answer)).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            do_GET = do_POST = handle_any

            def log_message(self, *_) -> None: ...

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        address = f"http://127.0.0.1:{server.server_port}"
        with tempfile.NamedTemporaryFile("w", suffix=".py") as fake:
            fake.write(FAKE_WEB)
            fake.flush()
            # Short waits, so a bad version is given up on quickly.
            quick = (
                "import runpy, smoke; smoke.wait_for.__defaults__ = (0.3, 0.05);"
                f"runpy.run_path({str(HERE / 'deploy.py')!r}, run_name='__main__')"
            )
            result = subprocess.run(
                [sys.executable, "-c", quick],
                cwd=HERE,
                capture_output=True,
                text=True,
                timeout=60,
                env=os.environ
                | {
                    "COMMIT": "new",
                    "API_URL": f"{address}/live-api",
                    "SITE_URL": address,
                    "RENDER_API_URL": f"{address}/render",
                    "RENDER_SERVICE_ID": "srv-1",
                    "RENDER_API_KEY": "made-up-key",
                    "WATCH_MINUTES": "0.02",
                    "POLL_SECONDS": "0.05",
                    "WEB_RUNNER": f"{sys.executable} {fake.name} {address}",
                    "NO_PROXY": "127.0.0.1",
                    "no_proxy": "127.0.0.1",
                },
            )
        server.shutdown()
        server.server_close()
        self.assertNotIn("made-up-key", result.stdout + result.stderr)
        return result.returncode, result.stdout + result.stderr

    def assert_old_is_live(self, world: World) -> None:
        self.assertEqual((world.api, world.site), ("old", "site-old"))

    def test_a_good_version_stays(self) -> None:
        world = World()
        code, output = self.deploy(world)
        self.assertEqual(code, 0, output)
        self.assertEqual((world.api, world.site), ("new", "site-new"))
        self.assertEqual(world.log, ["api deploy new", "site deploy"])

    def test_a_failed_build_changes_nothing(self) -> None:
        world = World(build=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertEqual(world.log, ["api deploy new"])
        self.assert_old_is_live(world)

    def test_a_broken_api_comes_back_before_the_website_is_touched(self) -> None:
        world = World(api=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertEqual(world.log, ["api deploy new", "api rollback dep-old"])
        self.assert_old_is_live(world)
        self.assertIn("The old version is live again", output)

    def test_a_broken_website_takes_both_back(self) -> None:
        world = World(site=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertEqual(world.log[2:], ["site rollback site-old", "api rollback dep-old"])
        self.assert_old_is_live(world)

    def test_a_website_deploy_that_stops_halfway_takes_both_back(self) -> None:
        world = World(site_deploy=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assert_old_is_live(world)

    def test_errors_that_visitors_get_later_take_both_back(self) -> None:
        world = World(errors=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertIn("40.0% of the API's answers are errors", output)
        self.assert_old_is_live(world)

    def test_an_expired_build_is_built_again(self) -> None:
        world = World(api=True, rollback=True)
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertEqual(world.log[1:], ["api rollback dep-old", "api deploy old"])
        self.assert_old_is_live(world)

    def test_nothing_is_deployed_when_nobody_knows_what_is_live(self) -> None:
        world = World(site_status="Authentication error")
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertEqual(world.log, [])

    def test_the_websites_first_deploy(self) -> None:
        world = World(site_status="The Worker hawk-orbit has no deployments.")
        code, output = self.deploy(world)
        self.assertEqual(code, 0, output)

    def test_the_first_deploy_has_nothing_to_go_back_to(self) -> None:
        world = World(api=True)
        world.deploys = [{"id": "dep-0", "status": "build_failed", "commit": {"id": "x"}}]
        code, output = self.deploy(world)
        self.assertEqual(code, 1, output)
        self.assertIn("SOMEONE HAS TO LOOK AT THIS NOW", output)


if __name__ == "__main__":
    unittest.main()
