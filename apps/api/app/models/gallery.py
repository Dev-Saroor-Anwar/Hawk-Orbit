from datetime import date

from sqlalchemy import Boolean, Date, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.constants import (
    ALBUM_SLUG_MAX_LENGTH,
    ALBUM_TITLE_MAX_LENGTH,
    ALT_TEXT_MAX_LENGTH,
    CAPTION_MAX_LENGTH,
    CATEGORY_NAME_MAX_LENGTH,
    CATEGORY_SLUG_MAX_LENGTH,
    FILE_PATH_MAX_LENGTH,
    PROGRAMME_MAX_LENGTH,
)
from app.database import Base, TimestampMixin


class GalleryCategory(TimestampMixin, Base):
    __tablename__ = "gallery_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(CATEGORY_NAME_MAX_LENGTH), unique=True)
    slug: Mapped[str] = mapped_column(String(CATEGORY_SLUG_MAX_LENGTH), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    photos: Mapped[list["GalleryPhoto"]] = relationship(back_populates="category")


class GalleryAlbum(TimestampMixin, Base):
    """A named set of photos, such as one day of a programme."""

    __tablename__ = "gallery_albums"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(ALBUM_TITLE_MAX_LENGTH))
    slug: Mapped[str] = mapped_column(String(ALBUM_SLUG_MAX_LENGTH), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    event_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Not a foreign key: if the cover photo is deleted or moved, the album's first photo is used.
    cover_photo_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    photos: Mapped[list["GalleryPhoto"]] = relationship(back_populates="album")


class GalleryPhoto(TimestampMixin, Base):
    __tablename__ = "gallery_photos"

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("gallery_categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    album_id: Mapped[int | None] = mapped_column(
        ForeignKey("gallery_albums.id", ondelete="SET NULL"), nullable=True, index=True
    )
    image_path: Mapped[str] = mapped_column(String(FILE_PATH_MAX_LENGTH))
    thumb_path: Mapped[str] = mapped_column(String(FILE_PATH_MAX_LENGTH))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    thumb_width: Mapped[int] = mapped_column(Integer)
    thumb_height: Mapped[int] = mapped_column(Integer)
    caption: Mapped[str] = mapped_column(String(CAPTION_MAX_LENGTH), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    alt_text: Mapped[str] = mapped_column(String(ALT_TEXT_MAX_LENGTH), default="")
    programme: Mapped[str | None] = mapped_column(String(PROGRAMME_MAX_LENGTH), nullable=True)
    taken_on: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    category: Mapped[GalleryCategory | None] = relationship(back_populates="photos", lazy="joined")
    album: Mapped[GalleryAlbum | None] = relationship(back_populates="photos", lazy="joined")
