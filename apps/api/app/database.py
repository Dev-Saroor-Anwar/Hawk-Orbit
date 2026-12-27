"""Database engine, session factory and the declarative base for models."""

from datetime import UTC, datetime

from sqlalchemy import DateTime, MetaData
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.config import get_settings
from app.constants import DB_NAMING_CONVENTION


def utcnow() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=DB_NAMING_CONVENTION)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )


def _engine():
    settings = get_settings()
    options = {}
    if not settings.database_url.startswith("sqlite"):
        options = {
            "pool_size": settings.db_pool_size,
            "max_overflow": settings.db_pool_overflow,
            "pool_timeout": settings.db_pool_wait_seconds,
        }
    return create_async_engine(settings.database_url, pool_pre_ping=True, **options)


engine = _engine()
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)
