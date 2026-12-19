from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import ALT_TEXT_MAX_LENGTH, FILE_PATH_MAX_LENGTH, SITE_IMAGE_KEY_MAX_LENGTH
from app.database import Base, TimestampMixin


class SiteImage(TimestampMixin, Base):
    """The image chosen for one fixed spot on the website, such as the homepage hero."""

    __tablename__ = "site_images"

    key: Mapped[str] = mapped_column(String(SITE_IMAGE_KEY_MAX_LENGTH), primary_key=True)
    image_path: Mapped[str] = mapped_column(String(FILE_PATH_MAX_LENGTH))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    alt_text: Mapped[str] = mapped_column(String(ALT_TEXT_MAX_LENGTH), default="")
