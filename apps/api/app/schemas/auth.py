from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.constants import MIN_PASSWORD_LENGTH, NAME_MAX_LENGTH

AdminRole = Literal["owner", "manager", "editor"]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)
]
Password = Annotated[str, Field(max_length=200)]
NewPassword = Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=200)]
Token = Annotated[str, Field(max_length=1000)]
Code = Annotated[str, Field(max_length=40)]


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str
    role: AdminRole
    two_step_enabled: bool


class TwoStepNeeded(BaseModel):
    """The answer to a right password when a code from the authenticator app comes next."""

    two_step_token: str


class TwoStepSignIn(BaseModel):
    token: Token
    code: Code


class TwoStepSetup(BaseModel):
    secret: str
    # What the QR code holds.
    uri: str


class CodeIn(BaseModel):
    code: Code


class RecoveryCodes(BaseModel):
    codes: list[str]


class PasswordIn(BaseModel):
    password: Password


class NameIn(BaseModel):
    name: Name


class PasswordChange(BaseModel):
    current_password: Password
    new_password: NewPassword


class SetPassword(BaseModel):
    token: Token
    password: NewPassword


class AdminCreate(BaseModel):
    email: EmailStr
    name: Name
    role: AdminRole


class AdminUpdate(BaseModel):
    email: EmailStr | None = None
    name: Name | None = None
    role: AdminRole | None = None
    is_active: bool | None = None


class AdminAccountOut(AdminOut):
    is_active: bool
    created_at: datetime
    last_sign_in_at: datetime | None


class AdminPasswordLink(BaseModel):
    """The website turns the token into a link, which the owner passes on."""

    admin: AdminAccountOut
    token: str
    hours: int


class ActivityOut(BaseModel):
    id: int
    created_at: datetime
    admin_id: int | None
    admin_name: str
    action: str
    label: str
    detail: str
