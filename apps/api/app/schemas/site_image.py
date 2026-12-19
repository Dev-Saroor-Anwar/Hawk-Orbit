from datetime import datetime

from pydantic import BaseModel


class SiteImageOut(BaseModel):
    """What the website needs to show one image spot."""

    url: str
    width: int
    height: int
    alt_text: str


class SiteImageSlotOut(BaseModel):
    """One image spot as listed in the admin panel, with its current image if set."""

    key: str
    page: str
    section: str
    label: str
    aspect: str
    image: SiteImageOut | None
    updated_at: datetime | None
