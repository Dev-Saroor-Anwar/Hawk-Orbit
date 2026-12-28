"""What each kind of job does. Import this module wherever jobs are added or run."""

import asyncio
import io
import uuid
from datetime import date
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.constants import EXPORT_FOLDER
from app.schemas.gallery import PhotoInput
from app.services import (
    applications,
    gallery,
    learning,
    parent_codes,
    payments,
    private_files,
    students,
)
from app.services.file_cleanup import delete_later
from app.services.jobs import JobError, Run, handles
from app.services.media import delete_media

NOT_SENT = "The email could not be sent. The server log says why."


@handles("application-email", "Email about an application")
async def _application_email(session: AsyncSession, run: Run) -> None:
    if not await applications.email_application(session, run.payload["application_id"], run.uuid):
        raise JobError(NOT_SENT)


@handles("receipt-email", "Payment receipt email")
async def _receipt_email(session: AsyncSession, run: Run) -> None:
    sent = await payments.email_receipt(session, run.payload["payment_id"], run.uuid)
    if not sent and get_settings().can_send_email:
        raise JobError(NOT_SENT)


@handles("parent-code-email", "Parent's code email")
async def _parent_code_email(session: AsyncSession, run: Run) -> None:
    if not await parent_codes.email_code(session, run.payload, run.uuid):
        raise JobError(NOT_SENT)


@handles("password-reset-email", "Password reset email")
async def _password_reset_email(session: AsyncSession, run: Run) -> None:
    if not await learning.email_reset_link(session, run.payload, run.uuid):
        raise JobError(NOT_SENT)


@handles("confirm-email", "Email to confirm an address")
async def _confirm_email(session: AsyncSession, run: Run) -> None:
    if not await students.email_confirmation(session, run.payload, run.uuid):
        raise JobError(NOT_SENT)


@handles("student-notice", "Email about a change to a student's account")
async def _student_notice(session: AsyncSession, run: Run) -> None:
    if not await students.email_notice(run.payload, run.uuid):
        raise JobError(NOT_SENT)


@handles("delete-files", "Deleting old files", attempts=8)
async def _delete_files(session: AsyncSession, run: Run) -> None:
    for path in run.payload["media"]:
        await asyncio.to_thread(delete_media, path)
    for path in run.payload["private"]:
        await asyncio.to_thread(private_files.delete, path)


@handles("photo", "Gallery photo", timeout=120, attempts=4, clears_cache=True)
async def _photo(session: AsyncSession, run: Run) -> dict[str, Any]:
    details = dict(run.payload["details"])
    if details["taken_on"]:
        details["taken_on"] = date.fromisoformat(details["taken_on"])
    path = run.payload["file"]
    data = await asyncio.to_thread(private_files.read, path)
    if data is None:
        raise JobError("The uploaded file is missing. Upload the photo again.")
    photo = await gallery.add_photo(session, PhotoInput(**details), data, run.new_media)
    await delete_later(session, private=[path])
    return {"photo_id": photo.id}


@handles("payments-export", "Payments CSV file", timeout=300, attempts=3)
async def _payments_export(session: AsyncSession, run: Run) -> dict[str, Any]:
    text = await payments.payments_csv(session, **run.payload)
    path = f"{EXPORT_FOLDER}/{uuid.uuid4().hex}.csv"
    file = io.BytesIO(("\ufeff" + text).encode())
    await asyncio.to_thread(private_files.save, path, file, "text/csv")
    return {"file": path, "filename": "hawk-orbit-payments.csv", "type": "text/csv"}
