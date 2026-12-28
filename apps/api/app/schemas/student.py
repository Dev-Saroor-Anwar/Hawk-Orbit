"""Shapes for students' own details, and for the students pages of the admin panel."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr

from app.schemas.auth import Name, Password, Token
from app.schemas.course import PaymentOut, SiteLanguage

StudentStatus = Literal["active", "blocked", "waiting"]


class NameChange(BaseModel):
    name: Name


class EmailChange(BaseModel):
    email: EmailStr
    password: Password
    language: SiteLanguage = "en"


class ConfirmationRequest(BaseModel):
    language: SiteLanguage = "en"


class ConfirmEmail(BaseModel):
    token: Token


class ConfirmedEmail(BaseModel):
    email: str


class AccountDeletion(BaseModel):
    password: Password


class AdminStudentOut(BaseModel):
    id: int
    name: str
    email: str
    email_confirmed: bool
    # waiting: under 18, and the parent hasn't confirmed yet.
    status: StudentStatus
    joined_at: datetime
    course_count: int
    certificate_count: int


class StudentCourseOut(BaseModel):
    course_id: int
    title: str
    enrolled_at: datetime
    expires_at: datetime | None
    active: bool
    lessons_done: int
    lesson_count: int


class StudentCertificateOut(BaseModel):
    code: str
    student_name: str
    course_title: str
    issued_at: datetime


class AdminStudentDetailOut(BaseModel):
    id: int
    name: str
    email: str
    email_confirmed: bool
    status: StudentStatus
    joined_at: datetime
    parent_email: str | None
    parent_confirmed_at: datetime | None
    language: str
    courses: list[StudentCourseOut]
    certificates: list[StudentCertificateOut]
    payments: list[PaymentOut]
    # Applications and messages sent with the same email address.
    application_count: int


class StudentCorrection(BaseModel):
    name: Name
    email: EmailStr
    # Also put the corrected name on certificates that were already issued.
    correct_certificates: bool = False
