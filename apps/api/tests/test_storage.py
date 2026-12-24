import io

import pytest
from pydantic import ValidationError

from app.config import Settings
from app.services.storage import IMMUTABLE_CACHE, LocalStorage, S3Storage, build_storage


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


@pytest.mark.parametrize(
    ("values", "problem"),
    [
        ({"cookie_samesite": "none"}, "COOKIE_SECURE=true"),
        ({"media_storage": "s3", "s3_bucket": "media"}, "S3_PUBLIC_URL"),
        ({"environment": "production", "secret_key": "change-me-in-production"}, "SECRET_KEY"),
    ],
)
def test_unsafe_production_settings_are_refused(values: dict, problem: str) -> None:
    with pytest.raises(ValidationError, match=problem):
        Settings(_env_file=None, **values)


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
