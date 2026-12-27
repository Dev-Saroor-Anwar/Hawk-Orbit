"""The example settings file, which new servers are set up from."""

import re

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
