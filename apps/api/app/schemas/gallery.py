from dataclasses import dataclass
from datetime import date, datetime

from pydantic import BaseModel


@dataclass(frozen=True)
class CategoryInput:
    name: str
    description: str = ""
    sort_order: int = 0


@dataclass(frozen=True)
class PhotoInput:
    """A photo's details as sent by the admin form, before cleaning."""

    category_id: int | None = None
    caption: str = ""
    description: str = ""
    alt_text: str = ""
    programme: str = ""
    taken_on: date | None = None
    is_featured: bool = False
    is_published: bool = True
    sort_order: int = 0


class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str
    sort_order: int
    photo_count: int


class CategoryRef(BaseModel):
    id: int
    name: str
    slug: str


class PhotoOut(BaseModel):
    id: int
    image_url: str
    thumb_url: str
    width: int
    height: int
    thumb_width: int
    thumb_height: int
    caption: str
    description: str
    alt_text: str
    programme: str | None
    taken_on: date | None
    category: CategoryRef | None
    is_featured: bool
    is_published: bool
    sort_order: int
    created_at: datetime
