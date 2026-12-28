import io

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.services.storage import (
    IMMUTABLE_CACHE,
    LocalStorage,
    S3Storage,
    build_storage,
    s3_client,
)


class NoSuchKey(Exception):
    pass


class FakeS3Client:
    """Just enough of boto3's S3 client for S3Storage."""

    class exceptions:  # noqa: N801 - mirrors boto3's attribute name
        NoSuchKey = NoSuchKey

    def __init__(self) -> None:
        self.objects: dict[tuple[str, str], dict] = {}

    def put_object(self, *, Bucket: str, Key: str, Body: bytes, **extra: str) -> None:  # noqa: N803
        self.objects[(Bucket, Key)] = {"Body": Body, **extra}

    def get_object(self, *, Bucket: str, Key: str) -> dict:  # noqa: N803
        if (Bucket, Key) not in self.objects:
            raise NoSuchKey(Key)
        return {"Body": io.BytesIO(self.objects[(Bucket, Key)]["Body"])}

    def delete_object(self, *, Bucket: str, Key: str) -> None:  # noqa: N803
        self.objects.pop((Bucket, Key), None)


def test_s3_storage_saves_reads_and_deletes() -> None:
    client = FakeS3Client()
    storage = S3Storage(client, "media", "https://media.example.org/", prefix="hawk-orbit")

    storage.save("gallery/a.webp", b"image", "image/webp")
    saved = client.objects[("media", "hawk-orbit/gallery/a.webp")]
    assert saved["ContentType"] == "image/webp"
    assert saved["CacheControl"] == IMMUTABLE_CACHE

    assert storage.read("gallery/a.webp") == b"image"
    assert storage.url("gallery/a.webp") == "https://media.example.org/hawk-orbit/gallery/a.webp"

    storage.delete("gallery/a.webp")
    assert storage.read("gallery/a.webp") is None


def test_local_storage_stays_inside_its_folder(tmp_path) -> None:
    storage = LocalStorage(tmp_path / "media", "/media")
    storage.save("team/a.webp", b"x", "image/webp")
    assert storage.read("team/a.webp") == b"x"
    assert storage.url("team/a.webp") == "/media/team/a.webp"
    assert storage.read("../outside.txt") is None
    with pytest.raises(ValueError):
        storage.save("../outside.txt", b"x", "text/plain")


def test_local_storage_is_the_default() -> None:
    assert isinstance(build_storage(Settings(_env_file=None)), LocalStorage)


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("postgres://u:p@host:5432/db", "postgresql+asyncpg://u:p@host:5432/db"),
        ("postgresql://u:p@host/db", "postgresql+asyncpg://u:p@host/db"),
        (
            "postgresql://u:p@host/db?sslmode=require",
            "postgresql+asyncpg://u:p@host/db?ssl=require",
        ),
        (
            # Neon's connection string
            "postgresql://u:p@ep-x.aws.neon.tech/db?sslmode=require&channel_binding=require",
            "postgresql+asyncpg://u:p@ep-x.aws.neon.tech/db?ssl=require",
        ),
        (
            "postgresql://u:p@host/db?channel_binding=require",
            "postgresql+asyncpg://u:p@host/db",
        ),
        ("postgresql+asyncpg://u:p@host/db", "postgresql+asyncpg://u:p@host/db"),
        ("sqlite+aiosqlite:///local.db", "sqlite+aiosqlite:///local.db"),
    ],
)
def test_hosted_database_urls_use_asyncpg(given: str, expected: str) -> None:
    assert Settings(_env_file=None, database_url=given).database_url == expected


PRODUCTION = {
    "environment": "production",
    "secret_key": "a-long-random-value",
    "cookie_secure": True,
    "site_url": "https://hawkorbit.org",
    "cors_origins": ["https://hawkorbit.org"],
    "database_url": "postgresql+asyncpg://u:p@db.example.com/db",
}
B2 = {
    "media_storage": "s3",
    "s3_endpoint_url": "https://s3.us-west-004.backblazeb2.com",
    "s3_region": "us-west-004",
    "s3_bucket": "media",
    "s3_access_key_id": "id",
    "s3_secret_access_key": "secret",
    "s3_public_url": "https://hawkorbit.org/storage/media",
}


@pytest.mark.parametrize(
    ("values", "problem"),
    [
        ({"cookie_samesite": "none"}, "COOKIE_SECURE=true"),
        ({"media_storage": "s3", "s3_bucket": "media"}, "S3_PUBLIC_URL"),
        ({**PRODUCTION, "secret_key": "change-me-in-production"}, "SECRET_KEY"),
        ({**PRODUCTION, "cookie_secure": False}, "COOKIE_SECURE"),
        ({**PRODUCTION, "site_url": "http://localhost:3000"}, "SITE_URL"),
        ({**PRODUCTION, "cors_origins": ["*"]}, "CORS_ORIGINS"),
        # The region is read from the usual endpoint (see test_config), but not from this one.
        ({**B2, "s3_endpoint_url": "https://b2.backblazeb2.com", "s3_region": "auto"}, "S3_REGION"),
    ],
)
def test_unsafe_production_settings_are_refused(values: dict, problem: str) -> None:
    with pytest.raises(ValidationError, match=problem):
        Settings(_env_file=None, **values)


def test_safe_production_settings_are_accepted() -> None:
    assert Settings(_env_file=None, **PRODUCTION, **B2).is_production


def test_uploads_go_to_the_bucket(admin_client, monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services import media
    from tests.test_team import make_png

    client = FakeS3Client()
    monkeypatch.setattr(
        media, "get_storage", lambda: S3Storage(client, "media", "https://media.example.org")
    )
    response = admin_client.post(
        "/admin/team",
        data={"name": "Ravi"},
        files={"photo": ("ravi.png", make_png(), "image/png")},
    )
    assert response.status_code == 201, response.text
    url = response.json()["photo_url"]
    assert url.startswith("https://media.example.org/team/") and url.endswith(".webp")
    assert ("media", url.removeprefix("https://media.example.org/")) in client.objects

    member_id = response.json()["id"]
    assert admin_client.delete(f"/admin/team/{member_id}").status_code == 204
    assert client.objects == {}


def _video_settings(monkeypatch: pytest.MonkeyPatch, delivery: str) -> None:
    settings = Settings(
        _env_file=None,
        media_storage="s3",
        s3_endpoint_url="https://s3.us-west-004.backblazeb2.com",
        s3_region="us-west-004",
        s3_access_key_id="key-id",
        s3_secret_access_key="key-secret",
        s3_bucket="hawk-orbit-media",
        s3_private_bucket="hawk-orbit-videos",
        s3_public_url="https://site.example.org/storage/media",
        s3_private_delivery_url=delivery,
    )
    monkeypatch.setattr("app.services.private_videos.get_settings", lambda: settings)
    monkeypatch.setattr("app.services.storage.get_settings", lambda: settings, raising=False)


def test_signed_video_links_go_to_the_bucket_by_default(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.private_videos import signed_bucket_url

    _video_settings(monkeypatch, "")
    url = signed_bucket_url("videos/a.mp4", "video/mp4")
    assert "backblazeb2.com/" in url and "hawk-orbit-videos" in url and "/videos/a.mp4?" in url
    assert "X-Amz-Signature=" in url
    assert "us-west-004" in url


def test_signed_video_links_can_go_through_the_website(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.private_videos import signed_bucket_url

    _video_settings(monkeypatch, "https://site.example.org/storage/lectures/")
    url = signed_bucket_url("videos/a.mp4", "video/mp4")
    # The bucket moves into the path, so the website only swaps the address in front.
    assert url.startswith(
        "https://site.example.org/storage/lectures/hawk-orbit-videos/videos/a.mp4?"
    )
    assert "X-Amz-Signature=" in url
    assert "X-Amz-Expires=7200" in url


def test_the_private_bucket_can_have_a_key_of_its_own() -> None:
    base = {"s3_endpoint_url": "https://s3.us-west-004.backblazeb2.com"}
    shared = Settings(_env_file=None, **base, s3_access_key_id="one", s3_secret_access_key="1")
    assert s3_client(shared, private=True) is s3_client(shared)
    own = Settings(
        _env_file=None,
        **base,
        s3_access_key_id="one",
        s3_secret_access_key="1",
        s3_private_access_key_id="two",
        s3_private_secret_access_key="2",
    )
    client = s3_client(own, private=True)
    assert client._request_signer._credentials.access_key == "two"
    assert s3_client(own)._request_signer._credentials.access_key == "one"
    with pytest.raises(ValidationError, match="S3_PRIVATE_SECRET_ACCESS_KEY"):
        Settings(_env_file=None, **B2, s3_private_access_key_id="two")


class RefusingS3Client(FakeS3Client):
    """Backblaze with a wrong key: it closes the connection while a file is being sent,
    and answers 403 to a request without a body."""

    def put_object(self, **_: object) -> None:
        from botocore.exceptions import ConnectionClosedError

        raise ConnectionClosedError(endpoint_url="https://s3.example.org/media/a.webp")

    def head_object(self, *, Bucket: str, Key: str) -> dict:  # noqa: N803
        from botocore.exceptions import ClientError

        raise ClientError({"Error": {"Code": "403", "Message": "Forbidden"}}, "HeadObject")


class DroppingS3Client(RefusingS3Client):
    """A connection that dropped, with a key that works."""

    def head_object(self, *, Bucket: str, Key: str) -> dict:  # noqa: N803
        from botocore.exceptions import ClientError

        raise ClientError({"Error": {"Code": "404", "Message": "Not Found"}}, "HeadObject")


def test_a_refused_key_is_named() -> None:
    from app.services.storage import StorageError

    storage = S3Storage(RefusingS3Client(), "hawk-orbit-media", "https://media.example.org")
    with pytest.raises(StorageError, match="S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY") as caught:
        storage.save("site/a.webp", b"image", "image/webp")
    assert "hawk-orbit-media" in str(caught.value)


def test_a_dropped_connection_says_try_again() -> None:
    from app.services.storage import StorageError

    storage = S3Storage(DroppingS3Client(), "hawk-orbit-media", "https://media.example.org")
    with pytest.raises(StorageError, match="dropped"):
        storage.save("site/a.webp", b"image", "image/webp")


def test_a_refused_upload_answers_with_the_reason(admin_client, monkeypatch) -> None:
    from app.services import media
    from tests.test_team import make_png

    monkeypatch.setattr(
        media,
        "get_storage",
        lambda: S3Storage(RefusingS3Client(), "hawk-orbit-media", "https://media.example.org"),
    )
    response = admin_client.post(
        "/admin/team", data={"name": "Ravi"}, files={"photo": ("r.png", make_png(), "image/png")}
    )
    assert response.status_code == 503
    assert "S3_ACCESS_KEY_ID" in response.json()["detail"]


def test_missing_files_are_still_none() -> None:
    storage = S3Storage(FakeS3Client(), "media", "https://media.example.org")
    assert storage.read("nothing.webp") is None
