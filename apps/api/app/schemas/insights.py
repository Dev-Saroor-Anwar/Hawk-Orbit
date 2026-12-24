from datetime import date

from pydantic import BaseModel, Field

from app.constants import PAGE_PATH_MAX_LENGTH


class PageViewIn(BaseModel):
    path: str = Field(min_length=1, max_length=PAGE_PATH_MAX_LENGTH)


class DailyVisits(BaseModel):
    day: date
    views: int
    visitors: int


class PageVisits(BaseModel):
    path: str
    views: int


class VisitInsights(BaseModel):
    days: int
    total_views: int
    total_visitors: int
    views_today: int
    visitors_today: int
    all_time_views: int
    daily: list[DailyVisits]
    top_pages: list[PageVisits]
