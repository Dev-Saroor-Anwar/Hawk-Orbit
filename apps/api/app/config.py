import re
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Hawk Orbit API"
    environment: str = "development"
    database_url: str = "postgresql+asyncpg://hawk:hawk@localhost:5432/hawk_orbit"
    # Database connections each copy of the API keeps open, how many more it may open in a
    # rush, and how long a request waits for a free one before it gets a 503. All copies and
    # workers together must stay under the database's own limit.
    db_pool_size: int = 5
    db_pool_overflow: int = 10
    db_pool_wait_seconds: float = 5
    cors_origins: list[str] = ["http://localhost:3000"]

    # Optional. Keeps the traffic limits across restarts and copies of the API, and the
    # answers for public pages. Without it, limits are counted in memory and every page
    # is read from the database.
    redis_url: str = ""
    # How many requests one IP address may make a minute, 0 for no limit. A whole class can
    # share one address, and so do all visitors whose pages the website builds, so this is
    # only meant to stop floods.
    requests_per_minute: int = 3000
    # The same for one signed-in student or admin, wherever they connect from.
    user_requests_per_minute: int = 600
    # A long random value, the same as API_PROXY_SECRET on the website. The website
    # forwards the browser's requests, so it tells the API each visitor's address; this
    # proves that it really is the website speaking.
    api_proxy_secret: str = ""
    # A long random value for the hourly check in .github/workflows/monitor.yml. With it
    # set, POST /internal/check answers whoever sends it; without it, that address is off.
    monitor_token: str = ""
    # For requests that don't come through the website: how many proxies the host puts in
    # front of the API. Each adds the address it heard from to the end of X-Forwarded-For,
    # and anything before those was typed in by the sender. 0 ignores the header.
    trusted_proxy_hops: int = 0

    # Admin sessions. Set SECRET_KEY to a long random value outside development.
    secret_key: str = "change-me-in-production"
    session_cookie_name: str = "ho_admin_session"
    session_hours: int = 12
    cookie_secure: bool = False
    # "lax" works when the website and API share a domain (example.org and
    # api.example.org). Use "none" when they are on different domains, such as
    # *.vercel.app and *.up.railway.app; that also needs COOKIE_SECURE=true.
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    # Student sign-ins on the public website last longer than admin ones.
    student_cookie_name: str = "ho_student_session"
    student_session_days: int = 30

    # Uploaded media. "local" keeps files in MEDIA_DIR, served by the API at
    # MEDIA_URL_PREFIX. "s3" keeps them in an S3-compatible bucket such as
    # Cloudflare R2, served from S3_PUBLIC_URL.
    media_storage: Literal["local", "s3"] = "local"
    media_dir: Path = API_ROOT / "uploads"
    media_url_prefix: str = "/media"
    max_upload_mb: int = 8
    # Lecture videos uploaded in the admin panel. They are never public: only students
    # whose access is current (and admins) get a link that plays them. Locally they
    # live in PRIVATE_MEDIA_DIR. With MEDIA_STORAGE=s3 they go to S3_PRIVATE_BUCKET, a
    # bucket with public access turned off, and students get short-lived signed links.
    private_media_dir: Path = API_ROOT / "private-uploads"
    max_video_upload_mb: int = 1024
    s3_private_bucket: str = ""
    # Optional: a key of its own for S3_PRIVATE_BUCKET. Without it, S3_ACCESS_KEY_ID is used
    # for both buckets. Backblaze's dashboard limits a key to one bucket or to all of them,
    # so two keys keep the API away from other projects' buckets on the same account.
    s3_private_access_key_id: str = ""
    s3_private_secret_access_key: str = ""
    # Optional: where students' browsers fetch lecture videos instead of the bucket's own
    # address, such as https://<website>/storage/lectures. The website's Cloudflare Worker
    # passes the signed request on to the bucket, so a host that charges for downloads
    # (Backblaze B2 past its free allowance) serves them for free through Cloudflare.
    s3_private_delivery_url: str = ""

    # Whether the API also runs the background jobs (emails, photos, exports). Turn it off
    # when workers run as processes of their own: python -m app.worker.
    jobs_in_api: bool = True
    # How many jobs one process works on at a time.
    job_workers: int = 2

    # For Cloudflare R2: https://<account id>.r2.cloudflarestorage.com
    # For Backblaze B2: https://s3.<region>.backblazeb2.com, with S3_REGION set to that
    # region (such as us-west-004), because B2 checks it in every signature.
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_bucket: str = ""
    s3_region: str = "auto"
    # The bucket's public address, such as https://media.example.org or the
    # bucket's r2.dev URL. Image links are built from it. With a private bucket that the
    # website's Worker reads (Backblaze B2 without a public bucket), it is
    # https://<website>/storage/media.
    s3_public_url: str = ""
    # Optional folder inside the bucket, so one bucket can serve several sites.
    s3_prefix: str = ""

    # Outgoing email for applications. With BREVO_API_KEY set, email goes through
    # Brevo's API; otherwise through SMTP_HOST. With neither, applications are only
    # saved in the admin panel.
    brevo_api_key: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True
    # The "From" address. For Brevo it must be a sender verified in your Brevo
    # account. Defaults to SMTP_USERNAME, then APPLICATIONS_EMAIL.
    mail_from: str = ""
    mail_from_name: str = "Hawk Orbit website"
    # Where new applications are sent.
    applications_email: str = ""

    # Razorpay, for paid courses. Without both keys, paid courses can't be bought online
    # and their page asks visitors to get in touch instead. Use test keys (rzp_test_…)
    # until the account is activated. The webhook secret is optional but recommended: it
    # lets Razorpay confirm a payment even if the buyer closes the tab before returning.
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    # The public website's address. Razorpay sends buyers who pay from in-app browsers
    # (Instagram, Facebook) back here, and receipt and password reset emails link to it.
    site_url: str = "http://localhost:3000"

    @field_validator("redis_url")
    @classmethod
    def check_redis_url(cls, url: str) -> str:
        """Name a wrongly pasted REDIS_URL at start-up, instead of failing deep inside Redis."""
        url = url.strip().strip("'\"")
        if url and not url.startswith(("redis://", "rediss://", "unix://")):
            raise ValueError(
                "REDIS_URL must start with rediss:// (or redis://). From Upstash, copy the "
                "address on the TCP tab, not the REST https:// address or a redis-cli command. "
                "Or leave REDIS_URL empty to run without Redis."
            )
        return url

    @field_validator("database_url")
    @classmethod
    def use_asyncpg(cls, url: str) -> str:
        """Accept database URLs as Railway, Render and Heroku give them.

        They look like ``postgres://…`` or ``postgresql://…``; the API needs the async
        driver, and asyncpg spells ``sslmode=require`` as ``ssl=require``. Neon adds
        ``channel_binding=require``, which asyncpg doesn't accept, so it is dropped.
        """
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                url = "postgresql+asyncpg://" + url.removeprefix(prefix)
        if url.startswith("postgresql+asyncpg://"):
            url = url.replace("sslmode=", "ssl=")
            base, _, query = url.partition("?")
            params = [p for p in query.split("&") if p and not p.startswith("channel_binding=")]
            url = f"{base}?{'&'.join(params)}" if params else base
        return url

    @model_validator(mode="after")
    def fill_in_derived_settings(self) -> "Settings":
        """Work out the settings that follow from others, so a host only needs the keys.
        A value set by hand always wins."""
        site = self.site_url.rstrip("/")
        if site.startswith("https://") and self.cors_origins == ["http://localhost:3000"]:
            self.cors_origins = [site]
        if match := re.match(r"https://s3\.([a-z0-9-]+)\.backblazeb2\.com", self.s3_endpoint_url):
            if self.s3_region == "auto":
                self.s3_region = match.group(1)
            # The website proxies both private buckets (see apps/web/storage-proxy.ts).
            if site.startswith("https://"):
                self.s3_public_url = self.s3_public_url or f"{site}/storage/media"
                delivery = f"{site}/storage/lectures"
                self.s3_private_delivery_url = self.s3_private_delivery_url or delivery
        return self

    @model_validator(mode="after")
    def check_production_settings(self) -> "Settings":
        problems = []
        if self.cookie_samesite == "none" and not self.cookie_secure:
            problems.append("COOKIE_SAMESITE=none needs COOKIE_SECURE=true")
        if self.media_storage == "s3":
            required = {
                "S3_BUCKET": self.s3_bucket,
                "S3_ACCESS_KEY_ID": self.s3_access_key_id,
                "S3_SECRET_ACCESS_KEY": self.s3_secret_access_key,
                "S3_PUBLIC_URL": self.s3_public_url,
            }
            problems += [f"MEDIA_STORAGE=s3 needs {name}" for name, v in required.items() if not v]
            if "backblazeb2.com" in self.s3_endpoint_url and self.s3_region == "auto":
                problems.append("Backblaze B2 needs S3_REGION, such as us-west-004")
            if bool(self.s3_private_access_key_id) != bool(self.s3_private_secret_access_key):
                problems.append(
                    "set both S3_PRIVATE_ACCESS_KEY_ID and S3_PRIVATE_SECRET_ACCESS_KEY, or neither"
                )
        if self.is_production:
            problems += self._production_problems()
        if problems:
            raise ValueError("; ".join(problems))
        return self

    def _production_problems(self) -> list[str]:
        """Settings still at their values for development. The site would seem to work, but
        be unsafe or send people to the wrong address."""
        problems = []
        if self.secret_key == "change-me-in-production":
            problems.append("set SECRET_KEY to a long random value in production")
        if not self.cookie_secure:
            problems.append("set COOKIE_SECURE=true in production")
        if not self.site_url.startswith("https://"):
            problems.append("set SITE_URL to the website's https:// address in production")
        if any("localhost" in origin or origin == "*" for origin in self.cors_origins):
            problems.append("set CORS_ORIGINS to the website's address in production")
        if "@localhost" in self.database_url:
            problems.append("set DATABASE_URL to the Neon connection string in production")
        if bool(self.razorpay_key_id) != bool(self.razorpay_key_secret):
            problems.append("set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither")
        if self.payments_enabled and not self.razorpay_webhook_secret:
            problems.append(
                "set RAZORPAY_WEBHOOK_SECRET to the secret of the Razorpay webhook, or payments "
                "that close the tab before returning are never unlocked"
            )
        return problems

    @property
    def private_storage_enabled(self) -> bool:
        return self.media_storage == "local" or bool(self.s3_private_bucket)

    @property
    def video_uploads_enabled(self) -> bool:
        return self.private_storage_enabled

    @property
    def can_send_email(self) -> bool:
        return bool((self.brevo_api_key or self.smtp_host) and self.sender_email)

    @property
    def email_enabled(self) -> bool:
        return bool((self.brevo_api_key or self.smtp_host) and self.applications_email)

    @property
    def sender_email(self) -> str:
        return self.mail_from or self.smtp_username or self.applications_email

    @property
    def payments_enabled(self) -> bool:
        return bool(self.razorpay_key_id and self.razorpay_key_secret)

    @property
    def payments_mode(self) -> str:
        """ "test", "live", or "off" when Razorpay keys aren't set."""
        if not self.payments_enabled:
            return "off"
        return "test" if self.razorpay_key_id.startswith("rzp_test_") else "live"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
