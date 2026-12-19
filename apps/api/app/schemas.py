from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str


class TeamMemberOut(BaseModel):
    id: int
    name: str
    position: str | None
    description: str
    photo_url: str | None
    sort_order: int
    is_published: bool
    updated_at: datetime
