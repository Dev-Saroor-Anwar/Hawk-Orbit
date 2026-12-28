#!/usr/bin/env python3
"""The hourly check of the live site, run by .github/workflows/monitor.yml. A failed run
makes GitHub email the repository's owner.

It fails when:
- the website or the API doesn't answer, or the API can't reach the database
  (the same checks as scripts/smoke.py);
- more than 5% of the API's recent answers were server errors;
- a payment had to be recovered: Razorpay took it but neither the webhook nor the
  student's browser told the site. The API records it (which enrols the student and
  sends the receipt), and the failure says to check the Razorpay webhook;
- a background job (an email, a photo, an export) gave up in the last day.

    SITE_URL=https://… API_URL=https://… MONITOR_TOKEN=… python3 scripts/monitor.py
"""

import json
import os
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke  # noqa: E402


def internal_check(api: str, token: str) -> dict:
    request = urllib.request.Request(
        f"{api}/internal/check",
        data=b"",
        method="POST",
        headers={"Authorization": f"Bearer {token}", "User-Agent": "hawk-orbit-monitor"},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as error:
        if error.code == 404:
            raise smoke.Problem(
                "the API refused the check: MONITOR_TOKEN differs between GitHub and Render,"
                " or isn't set on Render"
            ) from None
        raise smoke.Problem(f"the API's check answered {error.code}") from None
    except OSError as error:
        raise smoke.Problem(f"the API's check can't be reached: {error}") from None


def problems_in(report: dict) -> list[str]:
    found = []
    if report.get("payments_fixed"):
        found.append(
            f"{report['payments_fixed']} payment(s) went through at Razorpay but the site wasn't"
            " told. They are recorded now and the students have access, but check the webhook"
            " in Razorpay (address and secret) and its delivery log."
        )
    if report.get("failed_jobs"):
        found.append(
            f"{report['failed_jobs']} background job(s) gave up in the last day."
            " See the admin panel's failed jobs, and try them again there."
        )
    return found


def main() -> int:
    site = os.environ.get("SITE_URL", "").rstrip("/")
    api = os.environ.get("API_URL", "").rstrip("/")
    token = os.environ.get("MONITOR_TOKEN", "")
    missing = [
        n for n, v in (("SITE_URL", site), ("API_URL", api), ("MONITOR_TOKEN", token)) if not v
    ]
    if missing:
        print(f"Missing setting(s): {', '.join(missing)}. See README > Alerts.")
        return 1
    found = []
    try:
        # A free host may be asleep; give it time to wake.
        smoke.wait_for(lambda: smoke.check_api(api))
        smoke.wait_for(lambda: smoke.check_site(site))
        smoke.check_errors(api)
    except smoke.Problem as problem:
        found.append(f"The site isn't working: {problem}")
    try:
        report = internal_check(api, token)
        print(
            f"Checked {report['payments_checked']} open order(s);"
            f" {report['payments_fixed']} needed recording. {report['failed_jobs']} failed job(s)."
        )
        found += problems_in(report)
    except smoke.Problem as problem:
        found.append(str(problem))
    if found:
        print("NEEDS ATTENTION:")
        for line in found:
            print(f"- {line}")
        return 1
    print("All good.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
