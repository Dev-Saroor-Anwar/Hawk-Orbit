"""Sends plain-text email through the SMTP server set in the environment."""

import logging
import smtplib
from email.message import EmailMessage

from app.config import get_settings

logger = logging.getLogger(__name__)

SMTP_TIMEOUT_SECONDS = 20


def send_email(*, to: str, subject: str, body: str, reply_to: str | None = None) -> bool:
    """Send one email. Returns False, and logs why, if it could not be sent."""
    settings = get_settings()
    if not settings.smtp_host:
        logger.info("SMTP_HOST is not set, so the email %r was not sent.", subject)
        return False

    message = EmailMessage()
    message["From"] = settings.mail_from or settings.smtp_username
    message["To"] = to
    message["Subject"] = subject
    if reply_to:
        message["Reply-To"] = reply_to
    message.set_content(body)

    try:
        server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=SMTP_TIMEOUT_SECONDS)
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
