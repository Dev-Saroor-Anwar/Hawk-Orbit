"""Sends plain-text email through Brevo's API, or an SMTP server, as set in the environment."""

import logging
import smtplib
from email.message import EmailMessage
from email.utils import formataddr

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"
MAIL_TIMEOUT_SECONDS = 20


def send_email(
    *,
    to: str,
    subject: str,
    body: str,
    reply_to: str | None = None,
    idempotency_key: str | None = None,
) -> bool:
    """Send one email. Returns False, and logs why, if it could not be sent. With an
    ``idempotency_key`` (a UUID), Brevo sends it once even if we have to ask again.

    Brevo is used when BREVO_API_KEY is set. Otherwise SMTP is used when SMTP_HOST is set.
    """
    settings = get_settings()
    if settings.brevo_api_key:
        return _send_with_brevo(
            to=to, subject=subject, body=body, reply_to=reply_to, idempotency_key=idempotency_key
        )
    if settings.smtp_host:
        return _send_with_smtp(to=to, subject=subject, body=body, reply_to=reply_to)
    logger.info("No email service is set up, so the email %r was not sent.", subject)
    return False


def _send_with_brevo(
    *, to: str, subject: str, body: str, reply_to: str | None, idempotency_key: str | None
) -> bool:
    settings = get_settings()
    payload: dict = {
        "sender": {"name": settings.mail_from_name, "email": settings.sender_email},
        "to": [{"email": to}],
        "subject": subject,
        "textContent": body,
    }
    if reply_to:
        payload["replyTo"] = {"email": reply_to}
    if idempotency_key:
        payload["headers"] = {"idempotencyKey": idempotency_key}
    try:
        response = httpx.post(
            BREVO_SEND_URL,
            json=payload,
            headers={"api-key": settings.brevo_api_key, "accept": "application/json"},
            timeout=MAIL_TIMEOUT_SECONDS,
        )
    except httpx.HTTPError:
        logger.exception("Could not reach Brevo to send the email %r.", subject)
        return False
    if response.status_code == 400 and '"duplicate_parameter"' in response.text:
        return True  # An earlier try did arrive, though its answer didn't reach us.
    if response.is_error:
        logger.error(
            "Brevo refused the email %r (%s): %s", subject, response.status_code, response.text
        )
        return False
    return True


def _send_with_smtp(*, to: str, subject: str, body: str, reply_to: str | None) -> bool:
    settings = get_settings()
    message = EmailMessage()
    message["From"] = formataddr((settings.mail_from_name, settings.sender_email))
    message["To"] = to
    message["Subject"] = subject
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(body)

    try:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=MAIL_TIMEOUT_SECONDS)
        with server as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except (smtplib.SMTPException, OSError):
        logger.exception("Could not send the email %r.", subject)
        return False
    return True
