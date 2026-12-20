from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Hawk Orbit API"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://hawk:hawk@localhost:5432/hawk_orbit"
    cors_origins: list[str] = ["http://localhost:3000"]

    # Admin sessions. Set SECRET_KEY to a long random value outside development.
    secret_key: str = "change-me-in-production"
    session_cookie_name: str = "ho_admin_session"
    session_hours: int = 12
    cookie_secure: bool = False

    # Uploaded media. Stored on disk for now; can move to object storage later.
    media_dir: Path = API_ROOT / "uploads"
    media_url_prefix: str = "/media"
    max_upload_mb: int = 8

    # Outgoing email for applications. Leave SMTP_HOST empty to only save
    # applications in the admin panel without emailing them.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True
    # The "From" address. Defaults to SMTP_USERNAME.
    mail_from: str = ""
    # Where new applications are sent.
    applications_email: str = ""

    @property
    def email_enabled(self) -> bool:
        return bool(self.smtp_host and self.applications_email)

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
