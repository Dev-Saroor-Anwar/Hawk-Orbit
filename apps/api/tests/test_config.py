"""The example settings file, which new servers are set up from."""

import re

import pytest
from pydantic import ValidationError

from app.config import API_ROOT, Settings

EXAMPLE = (API_ROOT / ".env.example").read_text(encoding="utf-8")
VALUES = dict(re.findall(r"^([A-Z0-9_]+)=(.*)$", EXAMPLE, flags=re.MULTILINE))
# Rarely changed, so not worth a line in the example.
LEFT_OUT = {
    "APP_NAME",
    "SESSION_COOKIE_NAME",
    "SESSION_HOURS",
    "STUDENT_COOKIE_NAME",
    "MEDIA_DIR",
    "MEDIA_URL_PREFIX",
    "MAX_UPLOAD_MB",
    "PRIVATE_MEDIA_DIR",
    "S3_PREFIX",
}


def test_example_lists_every_setting() -> None:
    settings = {name.upper() for name in Settings.model_fields}
    assert settings - set(VALUES) == LEFT_OUT
    assert set(VALUES) <= settings, "the example has settings the API doesn't read"


def test_example_holds_no_secrets() -> None:
    secret = re.compile(r"(KEY|SECRET|PASSWORD|TOKEN)")
    filled = {name for name, value in VALUES.items() if secret.search(name) and value}
    # The placeholder, which the API refuses in production.
    assert filled == {"SECRET_KEY"}
    assert VALUES["SECRET_KEY"] == "change-me-in-production"


B2 = "https://s3.us-west-004.backblazeb2.com"
LIVE = {
    "environment": "production",
    "secret_key": "a-long-random-value-for-this-test-only",
    "cookie_secure": True,
    "site_url": "https://hawk-orbit.example.workers.dev/",
    "database_url": "postgresql://hawk:hawk@db.example.com/hawk_orbit",
}


def settings(**values: object) -> Settings:
    return Settings(_env_file=None, **values)  # type: ignore[call-arg]


def test_the_website_address_is_enough_for_cors_and_backblaze() -> None:
    s = settings(
        **LIVE,
        media_storage="s3",
        s3_endpoint_url=B2,
        s3_bucket="hawk-orbit-media",
        s3_private_bucket="hawk-orbit-videos",
        s3_access_key_id="id",
        s3_secret_access_key="secret",
    )
    assert s.cors_origins == ["https://hawk-orbit.example.workers.dev"]
    assert s.s3_region == "us-west-004"
    assert s.s3_public_url == "https://hawk-orbit.example.workers.dev/storage/media"
    assert s.s3_private_delivery_url == "https://hawk-orbit.example.workers.dev/storage/lectures"


def test_values_set_by_hand_win() -> None:
    s = settings(
        **LIVE,
        cors_origins=["https://hawkorbit.org"],
        s3_endpoint_url=B2,
        s3_region="eu-central-003",
        s3_public_url="https://media.hawkorbit.org",
    )
    assert s.cors_origins == ["https://hawkorbit.org"]
    assert s.s3_region == "eu-central-003"
    assert s.s3_public_url == "https://media.hawkorbit.org"


def test_other_storage_is_left_alone() -> None:
    s = settings(**LIVE, s3_endpoint_url="https://acct.r2.cloudflarestorage.com")
    assert s.s3_region == "auto"
    assert s.s3_public_url == s.s3_private_delivery_url == ""


def test_production_names_missing_keys() -> None:

    with pytest.raises(ValidationError, match="DATABASE_URL"):
        settings(**{**LIVE, "database_url": "postgresql://hawk:hawk@localhost:5432/hawk_orbit"})
    with pytest.raises(ValidationError, match="RAZORPAY_KEY_SECRET"):
        settings(**LIVE, razorpay_key_id="rzp_test_x")
    with pytest.raises(ValidationError, match="RAZORPAY_WEBHOOK_SECRET"):
        settings(**LIVE, razorpay_key_id="rzp_test_x", razorpay_key_secret="s")
    keys = {"razorpay_key_id": "rzp_test_x", "razorpay_key_secret": "s"}
    settings(**LIVE, **keys, razorpay_webhook_secret="w")


@pytest.mark.parametrize(
    "pasted",
    ["https://example.upstash.io", "redis-cli --tls -u redis://default:x@example.upstash.io:6379"],
)
def test_a_wrong_redis_address_is_named(pasted: str) -> None:
    with pytest.raises(ValidationError, match="REDIS_URL must start with rediss://"):
        settings(redis_url=pasted)


def test_a_redis_address_is_tidied() -> None:
    url = "rediss://default:x@example.upstash.io:6379"
    assert settings(redis_url=f' "{url}" ').redis_url == url
    assert settings(redis_url="").redis_url == ""
