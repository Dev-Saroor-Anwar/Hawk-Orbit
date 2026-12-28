"""Database models. Import every model here so Alembic and create_all see its table."""

from app.models.admin_activity import AdminActivity
from app.models.admin_user import AdminUser
from app.models.application import Application
from app.models.course import Course, CourseCategory, Lesson
from app.models.gallery import GalleryAlbum, GalleryCategory, GalleryPhoto
from app.models.job import Job
from app.models.page_view import PageView
from app.models.site_image import SiteImage
from app.models.student import Certificate, Enrollment, LessonProgress, Payment, Student
from app.models.team_member import TeamMember

__all__ = [
    "AdminActivity",
    "AdminUser",
    "Application",
    "Certificate",
    "Course",
    "CourseCategory",
    "Enrollment",
    "GalleryAlbum",
    "GalleryCategory",
    "GalleryPhoto",
    "Job",
    "Lesson",
    "LessonProgress",
    "PageView",
    "Payment",
    "SiteImage",
    "Student",
    "TeamMember",
]
