"""HTTP routes. Every router is collected in ``api_router`` and mounted in main.py."""

from fastapi import APIRouter

from app.dependencies import ManagersOnly, OwnersOnly
from app.routes import (
    admin_students,
    admins,
    applications,
    auth,
    courses,
    gallery,
    health,
    insights,
    jobs,
    monitor,
    overview,
    payments,
    profile,
    site_images,
    students,
    team,
    videos,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(team.public_router)
api_router.include_router(team.admin_router)
api_router.include_router(gallery.public_router)
api_router.include_router(gallery.admin_router)
api_router.include_router(site_images.public_router)
api_router.include_router(site_images.admin_router)
api_router.include_router(applications.public_router)
api_router.include_router(applications.admin_router, dependencies=[ManagersOnly])
api_router.include_router(insights.public_router)
api_router.include_router(insights.admin_router)
api_router.include_router(courses.public_router)
api_router.include_router(courses.admin_router)
api_router.include_router(students.router)
api_router.include_router(profile.router)
api_router.include_router(students.learn_router)
api_router.include_router(payments.router)
api_router.include_router(payments.learn_router)
api_router.include_router(payments.admin_router, dependencies=[ManagersOnly])
api_router.include_router(videos.router)
api_router.include_router(monitor.router)
api_router.include_router(jobs.router)
api_router.include_router(overview.router)
api_router.include_router(admin_students.router, dependencies=[ManagersOnly])
api_router.include_router(admins.router, dependencies=[OwnersOnly])
api_router.include_router(admins.activity_router, dependencies=[OwnersOnly])
