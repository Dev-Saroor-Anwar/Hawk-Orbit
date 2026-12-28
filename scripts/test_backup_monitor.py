"""Tests for the pure parts of backup.py and monitor.py.

python3 -m unittest discover scripts
"""

import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup  # noqa: E402
import monitor  # noqa: E402


def names(*days: str) -> list[str]:
    return [backup.object_name(dt.date.fromisoformat(day)) for day in days]


class Pruning(unittest.TestCase):
    def test_keeps_the_last_30_days(self) -> None:
        today = dt.date(2027, 3, 31)
        recent = [today - dt.timedelta(days=n) for n in range(30)]
        self.assertEqual(backup.to_delete(names(*(d.isoformat() for d in recent)), today), [])

    def test_keeps_the_first_of_each_month_for_a_year(self) -> None:
        today = dt.date(2027, 3, 31)
        old = names(
            "2027-01-01", "2027-01-02", "2027-02-01", "2027-02-15", "2026-03-04", "2026-04-01"
        )
        self.assertEqual(
            backup.to_delete(old, today),
            names("2026-03-04", "2027-01-02", "2027-02-15"),
        )

    def test_leaves_other_files_alone(self) -> None:
        today = dt.date(2027, 3, 31)
        others = ["database/notes.txt", "database/hawk-orbit-2020-01-01.dump", "other/x"]
        self.assertEqual(backup.to_delete(others, today), [])


class DatabaseAddress(unittest.TestCase):
    def test_the_apis_form_works_for_pg_dump(self) -> None:
        self.assertEqual(
            backup.libpq_url("postgresql+asyncpg://u:p@h/db?ssl=require"),
            "postgresql://u:p@h/db?sslmode=require",
        )
        neon = "postgresql://u:p@ep-x.neon.tech/neondb?sslmode=require&channel_binding=require"
        self.assertEqual(backup.libpq_url(neon), neon)
        self.assertEqual(
            backup.libpq_url("postgres://u@h/db"), "postgres://u@h/db"
        )  # libpq takes both


class Region(unittest.TestCase):
    def test_read_from_a_backblaze_endpoint(self) -> None:
        self.assertEqual(backup.region_of("https://s3.us-west-004.backblazeb2.com"), "us-west-004")

    def test_a_given_region_wins(self) -> None:
        endpoint = "https://s3.us-west-004.backblazeb2.com"
        self.assertEqual(backup.region_of(endpoint, "eu-central-003"), "eu-central-003")

    def test_unknown_for_other_hosts(self) -> None:
        self.assertEqual(backup.region_of("https://acct.r2.cloudflarestorage.com"), "")


class MonitorReport(unittest.TestCase):
    def test_a_quiet_report(self) -> None:
        self.assertEqual(
            monitor.problems_in({"payments_checked": 3, "payments_fixed": 0, "failed_jobs": 0}), []
        )

    def test_recovered_payments_and_failed_jobs_need_attention(self) -> None:
        found = monitor.problems_in({"payments_checked": 3, "payments_fixed": 1, "failed_jobs": 2})
        self.assertEqual(len(found), 2)
        self.assertIn("webhook", found[0])


if __name__ == "__main__":
    unittest.main()
