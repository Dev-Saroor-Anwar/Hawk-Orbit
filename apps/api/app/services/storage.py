"""Where uploaded media files live: on local disk in development, or in an
S3-compatible bucket such as Cloudflare R2 in production.

Files are named by their path relative to the media root, e.g. ``gallery/3f2c….webp``.
"""

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)

# Every file name is a fresh random id, so browsers and CDNs may keep files forever.
IMMUTABLE_CACHE = "public, max-age=31536000, immutable"


class StorageError(Exception):
    """The bucket refused or dropped a request. The message says what to check, and never
    holds a key."""


# Error codes that mean the key itself is wrong, or not allowed this bucket.
KEY_REFUSED = {"AccessDenied", "403", "InvalidAccessKeyId", "SignatureDoesNotMatch", "Forbidden"}
# Any key name is fine for the check: a key that works gets "not found" for it.
ACCESS_CHECK_KEY = "hawk-orbit-access-check"


def _code(error: Exception) -> str:
    response = getattr(error, "response", None) or {}
    return str(response.get("Error", {}).get("Code", "")) or type(error).__name__


def _probe(client, bucket: str) -> str:
    """Why a write failed without an answer. Backblaze closes the connection when it
    refuses a key while the file is still being sent, which hides its reason; a request
    without a body gets the real answer."""
    from botocore.exceptions import BotoCoreError, ClientError

    try:
        client.head_object(Bucket=bucket, Key=ACCESS_CHECK_KEY)
    except ClientError as error:
        code = _code(error)
        return "" if code in ("404", "NoSuchKey", "NotFound") else code
    except BotoCoreError:
        return "unreachable"
    return ""


def _explain(code: str, bucket: str, key_settings: str) -> str:
    if code in KEY_REFUSED:
        return (
            f"The file store refused the key for the bucket {bucket} ({code}). On the API's "
            f"host, check that {key_settings} are the keyID and applicationKey of a key with "
            f"Read and Write access to {bucket}."
        )
    if code == "NoSuchBucket":
        return f"The file store has no bucket named {bucket}. Check the bucket name and endpoint."
    if code in ("", "unreachable"):
        return "The connection to the file store dropped. Please try again in a moment."
    return f"The file store refused the request ({code}). Please try again."


@contextmanager
def explained(client, bucket: str, key_settings: str) -> Iterator[None]:
    """Turns a bucket failure into a StorageError that names the setting to check.
    "Not found" passes through, for the callers that expect it."""
    from botocore.exceptions import BotoCoreError, ClientError

    try:
        yield
    except ClientError as error:
        code = _code(error)
        if code in ("404", "NoSuchKey", "NotFound"):
            raise
        logger.warning("The bucket %s refused a request: %s", bucket, code)
        raise StorageError(_explain(code, bucket, key_settings)) from error
    except BotoCoreError as error:
        code = _probe(client, bucket)
        logger.warning(
            "A request to the bucket %s failed (%s); check said: %s",
            bucket,
            error,
            code or "the key works",
        )
        raise StorageError(_explain(code, bucket, key_settings)) from error


MEDIA_KEYS = "S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY"


class Storage(Protocol):
    def save(self, relative: str, data: bytes, content_type: str) -> None: ...
    def read(self, relative: str) -> bytes | None: ...
    def delete(self, relative: str) -> None: ...
    def url(self, relative: str) -> str: ...


class LocalStorage:
    """Files in MEDIA_DIR, served by the API at MEDIA_URL_PREFIX."""

    def __init__(self, root: Path, url_prefix: str) -> None:
        self.root = root.resolve()
        self.url_prefix = url_prefix.rstrip("/")

    def _path(self, relative: str) -> Path | None:
        target = (self.root / relative).resolve()
        return target if target.is_relative_to(self.root) else None

    def save(self, relative: str, data: bytes, content_type: str) -> None:
        target = self._path(relative)
        if target is None:
            raise ValueError(f"Refusing to write outside the media folder: {relative}")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def read(self, relative: str) -> bytes | None:
        target = self._path(relative)
        if target is None or not target.is_file():
            return None
        return target.read_bytes()

    def delete(self, relative: str) -> None:
        target = self._path(relative)
        if target is not None and target.is_file():
            target.unlink()

    def url(self, relative: str) -> str:
        return f"{self.url_prefix}/{relative}"


class S3Storage:
    """Files in an S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2…),
    served from the bucket's public URL."""

    def __init__(self, client, bucket: str, public_url: str, prefix: str = "") -> None:
        self.client = client
        self.bucket = bucket
        self.public_url = public_url.rstrip("/")
        self.prefix = prefix.strip("/")

    def _key(self, relative: str) -> str:
        return f"{self.prefix}/{relative}" if self.prefix else relative

    def save(self, relative: str, data: bytes, content_type: str) -> None:
        with explained(self.client, self.bucket, MEDIA_KEYS):
            self.client.put_object(
                Bucket=self.bucket,
                Key=self._key(relative),
                Body=data,
                ContentType=content_type,
                CacheControl=IMMUTABLE_CACHE,
            )

    def read(self, relative: str) -> bytes | None:
        try:
            with explained(self.client, self.bucket, MEDIA_KEYS):
                response = self.client.get_object(Bucket=self.bucket, Key=self._key(relative))
                return response["Body"].read()
        except self.client.exceptions.NoSuchKey:
            return None

    def delete(self, relative: str) -> None:
        with explained(self.client, self.bucket, MEDIA_KEYS):
            self.client.delete_object(Bucket=self.bucket, Key=self._key(relative))

    def url(self, relative: str) -> str:
        return f"{self.public_url}/{self._key(relative)}"


@lru_cache(maxsize=4)
def _s3_client_for(endpoint: str, key_id: str, secret: str, region: str, path_style: bool):
    import boto3
    from botocore.config import Config

    addressing = {"addressing_style": "path"} if path_style else {}
    return boto3.client(
        "s3",
        endpoint_url=endpoint or None,
        aws_access_key_id=key_id,
        aws_secret_access_key=secret,
        region_name=region,
        config=Config(
            signature_version="s3v4",
            retries={"max_attempts": 3},
            s3=addressing,
            # Checksums only where S3 requires them: not every S3-compatible host (B2, R2,
            # MinIO) accepts the newer checksum headers that boto3 adds by default.
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
        ),
    )


def s3_client(settings: Settings, *, private: bool = False, path_style: bool = False):
    """The bucket client. Making one is slow, so it is kept; threads may share it.
    ``private`` is for S3_PRIVATE_BUCKET, with its own key when one is set.
    ``path_style`` puts the bucket in the path rather than the host name."""
    key_id, secret = settings.s3_access_key_id, settings.s3_secret_access_key
    if private and settings.s3_private_access_key_id:
        key_id = settings.s3_private_access_key_id
        secret = settings.s3_private_secret_access_key
    return _s3_client_for(settings.s3_endpoint_url, key_id, secret, settings.s3_region, path_style)


def build_storage(settings: Settings) -> Storage:
    if settings.media_storage == "s3":
        return S3Storage(
            s3_client(settings), settings.s3_bucket, settings.s3_public_url, settings.s3_prefix
        )
    return LocalStorage(settings.media_dir, settings.media_url_prefix)


@lru_cache
def get_storage() -> Storage:
    return build_storage(get_settings())
