"""Background jobs: tries, timeouts, the failed list, repeats, and doing without Redis."""

import asyncio
import io
from datetime import timedelta

import pytest
from fakeredis import FakeServer
from fastapi.testclient import TestClient
from sqlalchemy import select, update

from app.config import get_settings
from app.constants import JOB_LEASE_SECONDS
from app.database import utcnow
from app.models import Job
from app.services import applications as application_service
from app.services import job_queue, jobs, private_files, storage
from tests.test_applications import STUDENT as APPLICATION
from tests.test_applications import sent_emails  # noqa: F401  (fixture)
from tests.test_gallery import make_jpeg, upload
from tests.test_redis import redis_server  # noqa: F401  (fixture)


@pytest.fixture(params=["redis", "database"])
def either_queue(request: pytest.FixtureRequest) -> str:
    """Runs a test twice: with the queue in Redis, and without Redis."""
    if request.param == "redis":
        request.getfixturevalue("redis_server")
    return request.param


@pytest.fixture
def test_jobs(monkeypatch: pytest.MonkeyPatch) -> list:
    """Three kinds of job that only note what they did."""
    done: list = []
    monkeypatch.setattr(jobs, "KINDS", dict(jobs.KINDS))
    monkeypatch.setattr(jobs, "retry_delay", lambda attempt: 0)

    @jobs.handles("fine", "Works")
    async def fine(session, run) -> dict:
        done.append(run.payload["n"])
        return {"n": run.payload["n"]}

    @jobs.handles("flaky", "Works on the third try", attempts=3)
    async def flaky(session, run) -> None:
        done.append(run.attempt)
        if run.attempt < 3:
            raise jobs.JobError("Not yet.")

    @jobs.handles("broken", "Never works", attempts=3)
    async def broken(session, run) -> None:
        done.append(run.attempt)
        raise RuntimeError("password=hunter2")

    @jobs.handles("slow", "Takes too long", timeout=0.05, attempts=1)
    async def slow(session, run) -> None:
        await asyncio.sleep(5)

    return done


def add(client: TestClient, kind: str, payload: dict | None = None, **options) -> str:
    async def do() -> str:
        async with client.runner.sessions() as session:
            job_id, _ = await jobs.add(session, kind, payload or {}, **options)
            await session.commit()
        return job_id

    return client.portal.call(do)


def run_all(client: TestClient) -> None:
    client.portal.call(client.work)


def saved(client: TestClient, job_id: str) -> Job | None:
    async def do() -> Job | None:
        async with client.runner.sessions() as session:
            return await session.get(Job, job_id)

    return client.portal.call(do)


def change(client: TestClient, job_id: str, **values) -> None:
    async def do() -> None:
        async with client.runner.sessions() as session:
            await session.execute(update(Job).where(Job.id == job_id).values(**values))
            await session.commit()

    client.portal.call(do)


def test_a_job_runs_and_forgets_its_payload(
    either_queue: str, client: TestClient, test_jobs: list
) -> None:
    job_id = add(client, "fine", {"n": 7})
    run_all(client)
    job = saved(client, job_id)
    assert test_jobs == [7]
    assert (job.status, job.attempts, job.payload, job.result) == ("done", 1, {}, {"n": 7})


def test_a_failed_try_is_repeated(either_queue: str, client: TestClient, test_jobs: list) -> None:
    job_id = add(client, "flaky")
    run_all(client)
    job = saved(client, job_id)
    assert test_jobs == [1, 2, 3] and job.status == "done" and job.error is None


def test_retries_wait_longer_each_time() -> None:
    waits = [jobs.retry_delay(attempt) for attempt in range(1, 12)]
    for wait, expected in zip(waits, [15, 45, 135, 405, 1215], strict=False):
        assert expected * 0.8 <= wait <= expected * 1.2
    assert max(waits) <= 3600 * 1.2


def test_a_retry_is_not_run_early(
    either_queue: str, client: TestClient, test_jobs: list, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(jobs, "retry_delay", lambda attempt: 100)
    add(client, "flaky")
    run_all(client)
    assert test_jobs == [1]
    ran, seconds = client.portal.call(client.runner.run_next)
    assert not ran and 95 < seconds <= 100


def test_after_the_last_try_it_goes_to_the_failed_list(
    either_queue: str, admin_client: TestClient, test_jobs: list
) -> None:
    job_id = add(admin_client, "broken")
    run_all(admin_client)
    assert test_jobs == [1, 2, 3]
    [failed] = admin_client.get("/admin/jobs?status=failed").json()
    assert failed["id"] == job_id and failed["label"] == "Never works"
    # The error's own text may hold secrets, so it stays in the server log.
    assert "RuntimeError" in failed["error"] and "hunter2" not in failed["error"]

    again = admin_client.post(f"/admin/jobs/{job_id}/retry").json()
    assert again["status"] == "queued" and again["attempts"] == 0
    assert test_jobs == [1, 2, 3] * 2
    assert admin_client.delete(f"/admin/jobs/{job_id}").status_code == 204
    assert admin_client.get(f"/admin/jobs/{job_id}").status_code == 404


def test_a_job_that_takes_too_long_is_stopped(client: TestClient, test_jobs: list) -> None:
    job_id = add(client, "slow")
    run_all(client)
    job = saved(client, job_id)
    assert job.status == "failed" and "longer than" in job.error


def test_the_same_key_adds_one_job(client: TestClient, test_jobs: list) -> None:
    ids = {add(client, "fine", {"n": n}, key="only once") for n in range(3)}
    run_all(client)
    assert len(ids) == 1 and test_jobs == [0]


def test_a_job_is_gone_if_the_change_it_belongs_to_was_not_saved(
    client: TestClient, test_jobs: list
) -> None:
    async def undo() -> None:
        async with client.runner.sessions() as session:
            await jobs.add(session, "fine", {"n": 1})
            await session.rollback()
            await session.commit()

    client.portal.call(undo)
    run_all(client)
    assert test_jobs == []


def test_a_dead_workers_job_is_taken_over(
    either_queue: str,
    client: TestClient,
    test_jobs: list,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    job_id = add(client, "fine", {"n": 1})
    past = utcnow() - timedelta(seconds=1)
    # As a worker leaves it that died in the middle of its first try.
    change(client, job_id, status="running", attempts=1, locked_until=past)
    run_all(client)
    assert test_jobs == [1] and saved(client, job_id).attempts == 2


def test_a_job_that_kills_its_workers_is_given_up(client: TestClient, test_jobs: list) -> None:
    job_id = add(client, "broken")
    past = utcnow() - timedelta(seconds=1)
    change(client, job_id, status="running", attempts=3, locked_until=past)
    run_all(client)
    assert test_jobs == [] and saved(client, job_id).status == "failed"


def test_a_worker_that_was_replaced_changes_nothing(
    client: TestClient, test_jobs: list, monkeypatch: pytest.MonkeyPatch
) -> None:
    @jobs.handles("overtaken", "Another worker takes over meanwhile")
    async def overtaken(session, run) -> dict:
        async with client.runner.sessions() as other:
            await other.execute(update(Job).where(Job.id == run.id).values(attempts=2))
            await other.commit()
        return {"by": "the first worker"}

    job_id = add(client, "overtaken")
    run_all(client)
    job = saved(client, job_id)
    assert job.status == "running" and job.result is None


def test_redis_forgetting_everything_loses_no_job(
    redis_server: FakeServer,  # noqa: F811
    client: TestClient,
    test_jobs: list,
) -> None:
    async def add_and_forget() -> None:
        async with client.runner.sessions() as session:
            await jobs.add(session, "fine", {"n": 5})
            await session.commit()
        await jobs.announced()
        from app import redis_store

        await redis_store.run(lambda redis: redis.flushall())

    client.portal.call(add_and_forget)
    run_all(client)
    assert test_jobs == []
    client.runner.queue_filled = False  # as after a restart, and every hour of work
    client.runner.news = True
    run_all(client)
    assert test_jobs == [5]


def test_jobs_run_while_redis_is_down_and_after(
    redis_server: FakeServer,  # noqa: F811
    client: TestClient,
    test_jobs: list,
) -> None:
    redis_server.connected = False
    add(client, "fine", {"n": 1})
    run_all(client)
    assert test_jobs == [1]
    add(client, "fine", {"n": 2})
    redis_server.connected = True
    run_all(client)
    assert test_jobs == [1, 2]


def test_a_taken_job_is_hidden_from_other_workers(
    redis_server: FakeServer,  # noqa: F811
    client: TestClient,
    test_jobs: list,
) -> None:
    job_id = add(client, "fine", {"n": 1})

    async def take_twice() -> tuple:
        await jobs.announced()
        return await job_queue.take(), await job_queue.take()

    first, second = client.portal.call(take_twice)
    assert first == (job_id, None)
    assert second[0] is None and JOB_LEASE_SECONDS - 5 < second[1] <= JOB_LEASE_SECONDS


def test_the_background_runner(client: TestClient, test_jobs: list) -> None:
    """The real loop: it wakes up for a new job, and stops cleanly."""

    async def scenario() -> None:
        runner = jobs.Runner(client.runner.sessions, workers=1)
        runner.start()
        await asyncio.sleep(0.05)
        async with client.runner.sessions() as session:
            await jobs.add(session, "fine", {"n": 1})
            await session.commit()
        for _ in range(100):
            if test_jobs:
                break
            await asyncio.sleep(0.02)
        await runner.stop()
        assert runner not in jobs._runners

    client.portal.call(scenario)
    assert test_jobs == [1]


def test_stopping_gives_unfinished_jobs_back(
    client: TestClient, test_jobs: list, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(jobs, "JOB_STOP_SECONDS", 0.05)
    started = asyncio.Event()

    @jobs.handles("long", "Takes a while")
    async def long(session, run) -> None:
        started.set()
        await asyncio.sleep(30)

    async def scenario() -> str:
        runner = jobs.Runner(client.runner.sessions, workers=1)
        runner.start()
        async with client.runner.sessions() as session:
            job_id, _ = await jobs.add(session, "long", {})
            await session.commit()
        await asyncio.wait_for(started.wait(), 5)
        await runner.stop()
        return job_id

    job = saved(client, client.portal.call(scenario))
    assert (job.status, job.attempts) == ("queued", 0)


# What the site uses jobs for


def test_an_email_that_fails_is_sent_later(
    admin_client: TestClient,
    sent_emails: list,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    working = application_service.send_email
    monkeypatch.setattr(application_service, "send_email", lambda **_: False)
    assert admin_client.post("/applications", json=APPLICATION).status_code == 201
    [job] = admin_client.get("/admin/jobs").json()
    assert (job["kind"], job["status"], job["attempts"]) == ("application-email", "queued", 1)
    assert job["next_try_at"] and "could not be sent" in job["error"]
    assert admin_client.get("/admin/applications").json()[0]["emailed"] is False

    monkeypatch.setattr(application_service, "send_email", working)
    change(admin_client, job["id"], run_at=utcnow())
    admin_client.runner.news = True
    run_all(admin_client)
    assert len(sent_emails) == 1
    assert admin_client.get("/admin/applications").json()[0]["emailed"] is True


def post_photo(client: TestClient, file: bytes | None = None, key: str | None = None, **fields):
    return client.post(
        "/admin/gallery/photos/jobs",
        data={name: str(value) for name, value in fields.items()},
        files={"photo": ("photo.jpg", file or make_jpeg(), "image/jpeg")},
        headers={"Idempotency-Key": key} if key else {},
    )


def private_uploads() -> list:
    return list((get_settings().private_media_dir / "uploads").glob("*"))


@pytest.fixture(autouse=True)
def _private_folder(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "private_media_dir", tmp_path)


def test_a_photo_is_processed_in_the_background(admin_client: TestClient) -> None:
    admin_client.run_jobs = False
    fields = {"caption": "Day one", "taken_on": "2026-05-01", "is_published": "true"}
    response = post_photo(admin_client, **fields)
    job = response.json()
    assert response.status_code == 202 and job["status"] == "queued"
    assert admin_client.get("/admin/gallery/photos").json() == []
    assert len(private_uploads()) == 1

    admin_client.run_jobs = True
    job = admin_client.get("/admin/jobs", params={"ids": [job["id"]]}).json()[0]
    job = admin_client.get(f"/admin/jobs/{job['id']}").json()
    assert job["status"] == "done"
    [photo] = admin_client.get("/gallery/photos").json()
    assert photo["id"] == job["photo_id"] and photo["caption"] == "Day one"
    assert photo["taken_on"] == "2026-05-01" and photo["width"] == 2000
    assert private_uploads() == []


def test_the_same_upload_sent_twice_adds_one_photo(admin_client: TestClient) -> None:
    ids = {post_photo(admin_client, key="upload-0001").json()["id"] for _ in range(2)}
    assert len(ids) == 1 and private_uploads() == []
    assert len(admin_client.get("/admin/gallery/photos").json()) == 1


def test_a_wrong_upload_is_refused_at_once(admin_client: TestClient) -> None:
    assert post_photo(admin_client, b"not an image").status_code == 400
    assert post_photo(admin_client, album_id=99).status_code == 404
    assert private_uploads() == [] and admin_client.get("/admin/jobs").json() == []


def test_a_damaged_photo_fails_without_more_tries(admin_client: TestClient) -> None:
    job = post_photo(admin_client, make_jpeg()[:3000]).json()
    job = admin_client.get(f"/admin/jobs/{job['id']}").json()
    assert (job["status"], job["attempts"]) == ("failed", 1)
    assert job["error"] == "Upload a JPG, PNG or WebP image."


def test_jobs_are_for_admins(client: TestClient) -> None:
    for method, path in [
        ("GET", "/admin/jobs"),
        ("GET", "/admin/jobs/x"),
        ("GET", "/admin/jobs/x/file"),
        ("POST", "/admin/jobs/x/retry"),
        ("DELETE", "/admin/jobs/x"),
        ("POST", "/admin/gallery/photos/jobs"),
        ("POST", "/admin/payments/export"),
    ]:
        assert client.request(method, path).status_code == 401, path


def test_an_export_makes_the_same_file(admin_client: TestClient) -> None:
    job = admin_client.post("/admin/payments/export").json()
    job = admin_client.get(f"/admin/jobs/{job['id']}").json()
    assert job["status"] == "done" and job["has_file"]
    file = admin_client.get(f"/admin/jobs/{job['id']}/file")
    assert file.content == admin_client.get("/admin/payments/export.csv").content
    assert "hawk-orbit-payments.csv" in file.headers["Content-Disposition"]
    assert "no-store" in file.headers["Cache-Control"]


def test_old_jobs_and_their_files_are_cleaned_up(admin_client: TestClient) -> None:
    job_id = admin_client.post("/admin/payments/export").json()["id"]
    path = saved(admin_client, job_id).result["file"]
    assert private_files.read(path)

    admin_client.portal.call(jobs.tidy, admin_client.runner.sessions)
    assert saved(admin_client, job_id) is not None
    change(admin_client, job_id, finished_at=utcnow() - timedelta(days=2))
    admin_client.portal.call(jobs.tidy, admin_client.runner.sessions)
    assert saved(admin_client, job_id) is None and private_files.read(path) is None


def test_a_file_is_deleted_even_if_storage_is_down_at_first(
    admin_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(jobs, "retry_delay", lambda attempt: 0)
    photo = upload(admin_client)
    file = get_settings().media_dir / photo["image_url"].removeprefix("/media/")
    real, tries = storage.LocalStorage.delete, []

    def delete(self, relative: str) -> None:
        tries.append(relative)
        if len(tries) < 3:
            raise OSError("storage is down")
        real(self, relative)

    monkeypatch.setattr(storage.LocalStorage, "delete", delete)
    assert admin_client.delete(f"/admin/gallery/photos/{photo['id']}").status_code == 204
    assert not file.exists() and len(tries) == 4


def test_without_private_storage_the_panel_is_told(
    admin_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "media_storage", "s3")
    assert post_photo(admin_client).status_code == 503
    assert admin_client.post("/admin/payments/export").status_code == 503


def test_every_kind_can_finish_within_its_lease() -> None:
    longest = max(kind.timeout for kind in jobs.KINDS.values())
    assert longest + jobs.JOB_LOCK_MARGIN_SECONDS <= JOB_LEASE_SECONDS


def test_no_link_or_code_is_kept_in_the_database(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "brevo_api_key", "test-key")
    monkeypatch.setattr(get_settings(), "mail_from", "hello@example.org")
    client.run_jobs = False
    body = {"email": "nobody@example.com", "language": "en"}
    assert client.post("/students/forgot-password", json=body).status_code == 202

    async def payloads() -> list:
        async with client.runner.sessions() as session:
            return list(await session.scalars(select(Job.payload)))

    assert client.portal.call(payloads) == [body]


def test_images_are_checked_before_they_are_stored() -> None:
    from app.services.media import check_image

    check_image(make_jpeg())
    with pytest.raises(Exception, match="JPG, PNG or WebP"):
        check_image(io.BytesIO(b"GIF89a").getvalue())
