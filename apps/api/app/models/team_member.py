from sqlalchemy import Boolean, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.constants import FILE_PATH_MAX_LENGTH, NAME_MAX_LENGTH, POSITION_MAX_LENGTH
from app.database import Base, TimestampMixin


class TeamMember(TimestampMixin, Base):
    __tablename__ = "team_members"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(NAME_MAX_LENGTH))
    position: Mapped[str | None] = mapped_column(String(POSITION_MAX_LENGTH), nullable=True)
    description: Mapped[str] = mapped_column(Text, default="")
    photo_path: Mapped[str | None] = mapped_column(String(FILE_PATH_MAX_LENGTH), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True)
