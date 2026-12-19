from dataclasses import dataclass
from datetime import datetime

from pydantic import BaseModel


@dataclass(frozen=True)
class TeamMemberInput:
    """A team member's details as sent by the admin form, before cleaning."""

    name: str
    description: str = ""
    position: str = ""
    sort_order: int = 0
    is_published: bool = True


class TeamMemberOut(BaseModel):
    id: int
    name: str
    position: str | None
    description: str
    photo_url: str | None
    sort_order: int
    is_published: bool
    updated_at: datetime
