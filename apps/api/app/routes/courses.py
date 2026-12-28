from typing import Annotated

from fastapi import APIRouter, Body, Form, Response, UploadFile, status

from app.constants import (
    CATEGORY_NAME_MAX_LENGTH,
    COURSE_ACCESS_MONTHS_DEFAULT,
    COURSE_CACHE_SECONDS,
    COURSE_DESCRIPTION_MAX_LENGTH,
    COURSE_LANGUAGE_MAX_LENGTH,
    COURSE_LEVEL_MAX_LENGTH,
    COURSE_OUTCOME_MAX_LENGTH,
    COURSE_RENEWAL_PRICE_DEFAULT_INR,
    COURSE_SUMMARY_MAX_LENGTH,
    COURSE_TITLE_MAX_LENGTH,
    DESCRIPTION_MAX_LENGTH,
    LESSON_TITLE_MAX_LENGTH,
    NAME_MAX_LENGTH,
    TOTAL_HEADER,
    VIDEO_URL_MAX_LENGTH,
)
from app.dependencies import (
    CurrentAdmin,
    ManagersOnly,
    PageLimit,
    PageOffset,
    SessionDep,
    UploadLimit,
)
from app.schemas.course import (
    AdminCourseDetailOut,
    CertificateOut,
    CourseCategoryInput,
    CourseCategoryOut,
    CourseDetailOut,
    CourseInput,
    CourseOut,
    CourseStudentOut,
    GrantAccessRequest,
    LessonInput,
)
from app.services import cache
from app.services import courses as course_service
from app.services import learning as learning_service

public_router = APIRouter(tags=["courses"])
admin_router = APIRouter(prefix="/admin/courses", tags=["admin: courses"])

BoolField = Annotated[bool, Form()]
IntField = Annotated[int, Form()]
CategoryNameField = Annotated[str, Form(max_length=CATEGORY_NAME_MAX_LENGTH)]
DescriptionField = Annotated[str, Form(max_length=DESCRIPTION_MAX_LENGTH)]


# Public


@public_router.get("/courses/categories", response_model=list[CourseCategoryOut])
async def list_public_categories(session: SessionDep) -> Response:
    """Categories that have at least one published course."""
    return await cache.respond(
        "course-categories",
        list[CourseCategoryOut],
        lambda: course_service.list_categories(session, published_only=True),
        seconds=COURSE_CACHE_SECONDS,
    )


@public_router.get("/courses", response_model=list[CourseOut])
async def list_public_courses(
    session: SessionDep, category: str | None = None
) -> list[CourseOut] | Response:
    if category is not None:
        return await course_service.list_courses(
            session, published_only=True, category_slug=category
        )
    return await cache.respond(
        "courses",
        list[CourseOut],
        lambda: course_service.list_courses(session, published_only=True),
        seconds=COURSE_CACHE_SECONDS,
    )


@public_router.get("/courses/{slug}", response_model=CourseDetailOut)
async def get_public_course(slug: str, session: SessionDep) -> Response:
    """A published course and its lessons. Videos are only included for preview lessons."""
    return await cache.respond(
        f"course:{slug}",
        CourseDetailOut,
        lambda: course_service.public_course(session, slug),
        seconds=COURSE_CACHE_SECONDS,
    )


@public_router.get("/certificates/{code}", response_model=CertificateOut)
async def verify_certificate(code: str, session: SessionDep) -> CertificateOut:
    """Look up a certificate by the code printed on it, so anyone can check it is real."""
    return await learning_service.public_certificate(session, code)


# Admin: categories


@admin_router.get("/categories", response_model=list[CourseCategoryOut])
async def list_categories(session: SessionDep, _: CurrentAdmin) -> list[CourseCategoryOut]:
    return await course_service.list_categories(session)


@admin_router.post(
    "/categories", response_model=CourseCategoryOut, status_code=status.HTTP_201_CREATED
)
async def create_category(
    session: SessionDep,
    _: CurrentAdmin,
    name: CategoryNameField,
    description: DescriptionField = "",
    sort_order: IntField = 0,
) -> CourseCategoryOut:
    return await course_service.save_category(
        session, CourseCategoryInput(name, description, sort_order)
    )


@admin_router.put("/categories/{category_id}", response_model=CourseCategoryOut)
async def update_category(
    category_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    name: CategoryNameField,
    description: DescriptionField = "",
    sort_order: IntField = 0,
) -> CourseCategoryOut:
    return await course_service.save_category(
        session, CourseCategoryInput(name, description, sort_order), category_id
    )


@admin_router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(category_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    """Delete a category. Its courses are kept, without a category."""
    await course_service.delete_category(session, category_id)


# Admin: courses


def _course_input(
    title: str,
    category_id: int | None,
    summary: str,
    description: str,
    outcome: str,
    instructor: str,
    level: str,
    language: str,
    price_inr: int,
    is_published: bool,
    sort_order: int,
    access_months: int,
    renewal_price_inr: int,
) -> CourseInput:
    return CourseInput(
        title=title,
        category_id=category_id,
        summary=summary,
        description=description,
        outcome=outcome,
        instructor=instructor,
        level=level,
        language=language,
        price_inr=price_inr,
        is_published=is_published,
        sort_order=sort_order,
        access_months=access_months,
        renewal_price_inr=renewal_price_inr,
    )


TitleField = Annotated[str, Form(max_length=COURSE_TITLE_MAX_LENGTH)]
CategoryIdField = Annotated[int | None, Form()]
OutcomeField = Annotated[str, Form(max_length=COURSE_OUTCOME_MAX_LENGTH)]
SummaryField = Annotated[str, Form(max_length=COURSE_SUMMARY_MAX_LENGTH)]
CourseDescriptionField = Annotated[str, Form(max_length=COURSE_DESCRIPTION_MAX_LENGTH)]
InstructorField = Annotated[str, Form(max_length=NAME_MAX_LENGTH)]
LevelField = Annotated[str, Form(max_length=COURSE_LEVEL_MAX_LENGTH)]
LanguageField = Annotated[str, Form(max_length=COURSE_LANGUAGE_MAX_LENGTH)]


@admin_router.get("", response_model=list[CourseOut])
async def list_courses(session: SessionDep, _: CurrentAdmin) -> list[CourseOut]:
    return await course_service.list_courses(session)


@admin_router.get("/{course_id}", response_model=AdminCourseDetailOut)
async def get_course(course_id: int, session: SessionDep, _: CurrentAdmin) -> AdminCourseDetailOut:
    return await course_service.admin_course(session, course_id)


@admin_router.post(
    "",
    response_model=AdminCourseDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[UploadLimit],
)
async def create_course(
    session: SessionDep,
    _: CurrentAdmin,
    title: TitleField,
    category_id: CategoryIdField = None,
    summary: SummaryField = "",
    description: CourseDescriptionField = "",
    outcome: OutcomeField = "",
    instructor: InstructorField = "",
    level: LevelField = "",
    language: LanguageField = "",
    price_inr: IntField = 0,
    is_published: BoolField = False,
    sort_order: IntField = 0,
    access_months: IntField = COURSE_ACCESS_MONTHS_DEFAULT,
    renewal_price_inr: IntField = COURSE_RENEWAL_PRICE_DEFAULT_INR,
    cover: UploadFile | None = None,
) -> AdminCourseDetailOut:
    """Create a course. New courses stay hidden until ``is_published`` is set."""
    data = _course_input(
        title,
        category_id,
        summary,
        description,
        outcome,
        instructor,
        level,
        language,
        price_inr,
        is_published,
        sort_order,
        access_months,
        renewal_price_inr,
    )
    return await course_service.create_course(session, data, cover)


@admin_router.put("/{course_id}", response_model=AdminCourseDetailOut, dependencies=[UploadLimit])
async def update_course(
    course_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    title: TitleField,
    category_id: CategoryIdField = None,
    summary: SummaryField = "",
    description: CourseDescriptionField = "",
    outcome: OutcomeField = "",
    instructor: InstructorField = "",
    level: LevelField = "",
    language: LanguageField = "",
    price_inr: IntField = 0,
    is_published: BoolField = False,
    sort_order: IntField = 0,
    access_months: IntField = COURSE_ACCESS_MONTHS_DEFAULT,
    renewal_price_inr: IntField = COURSE_RENEWAL_PRICE_DEFAULT_INR,
    cover: UploadFile | None = None,
    remove_cover: BoolField = False,
) -> AdminCourseDetailOut:
    """Replace a course's details. Send a new ``cover`` to change the image, or
    ``remove_cover`` to clear it; send neither to keep it."""
    data = _course_input(
        title,
        category_id,
        summary,
        description,
        outcome,
        instructor,
        level,
        language,
        price_inr,
        is_published,
        sort_order,
        access_months,
        renewal_price_inr,
    )
    return await course_service.update_course(session, course_id, data, cover, remove_cover)


@admin_router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_course(course_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    """Delete a course and its lessons. Certificates already issued stay valid."""
    await course_service.delete_course(session, course_id)


@admin_router.get(
    "/{course_id}/students", response_model=list[CourseStudentOut], dependencies=[ManagersOnly]
)
async def list_course_students(
    course_id: int,
    session: SessionDep,
    response: Response,
    _: CurrentAdmin,
    limit: PageLimit = None,
    offset: PageOffset = 0,
) -> list[CourseStudentOut]:
    """Students in a course, newest first. With ``limit``, one page of them, and how many
    there are in the X-Total-Count header."""
    if limit is not None:
        total = await learning_service.count_course_students(session, course_id)
        response.headers[TOTAL_HEADER] = str(total)
    return await learning_service.course_students(session, course_id, limit, offset)


@admin_router.post(
    "/{course_id}/students", response_model=list[CourseStudentOut], dependencies=[ManagersOnly]
)
async def grant_access(
    course_id: int, body: GrantAccessRequest, session: SessionDep, _: CurrentAdmin
) -> list[CourseStudentOut]:
    """Give a student access by hand, for example after a cash or bank payment."""
    return await learning_service.grant_access(session, course_id, str(body.email))


@admin_router.delete(
    "/{course_id}/students/{student_id}",
    response_model=list[CourseStudentOut],
    dependencies=[ManagersOnly],
)
async def revoke_access(
    course_id: int, student_id: int, session: SessionDep, _: CurrentAdmin
) -> list[CourseStudentOut]:
    """Take a student out of the course. Their certificate, if any, stays valid."""
    return await learning_service.revoke_access(session, course_id, student_id)


# Admin: lessons

LessonTitleField = Annotated[str, Form(max_length=LESSON_TITLE_MAX_LENGTH)]
VideoUrlField = Annotated[str, Form(max_length=VIDEO_URL_MAX_LENGTH)]
LessonDescriptionField = Annotated[str, Form(max_length=COURSE_DESCRIPTION_MAX_LENGTH)]


@admin_router.post(
    "/{course_id}/lessons",
    dependencies=[UploadLimit],
    response_model=AdminCourseDetailOut,
    status_code=status.HTTP_201_CREATED,
)
async def add_lesson(
    course_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    title: LessonTitleField,
    video_url: VideoUrlField = "",
    description: LessonDescriptionField = "",
    duration_minutes: IntField = 0,
    is_preview: BoolField = False,
    is_published: BoolField = True,
    video: UploadFile | None = None,
) -> AdminCourseDetailOut:
    """Add a video lesson at the end of the course: upload a ``video`` file (MP4, MOV or
    WebM), kept private to enrolled students, or give a ``video_url``."""
    data = LessonInput(title, video_url, description, duration_minutes, is_preview, is_published)
    return await course_service.add_lesson(session, course_id, data, video)


@admin_router.put(
    "/lessons/{lesson_id}", response_model=AdminCourseDetailOut, dependencies=[UploadLimit]
)
async def update_lesson(
    lesson_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    title: LessonTitleField,
    video_url: VideoUrlField = "",
    description: LessonDescriptionField = "",
    duration_minutes: IntField = 0,
    is_preview: BoolField = False,
    is_published: BoolField = True,
    video: UploadFile | None = None,
    remove_video: BoolField = False,
) -> AdminCourseDetailOut:
    """Change a lesson. A new ``video`` file replaces the old one; ``remove_video``
    deletes the uploaded file so the lesson plays its ``video_url`` instead."""
    data = LessonInput(title, video_url, description, duration_minutes, is_preview, is_published)
    return await course_service.update_lesson(session, lesson_id, data, video, remove_video)


@admin_router.delete("/lessons/{lesson_id}", response_model=AdminCourseDetailOut)
async def delete_lesson(
    lesson_id: int, session: SessionDep, _: CurrentAdmin
) -> AdminCourseDetailOut:
    return await course_service.delete_lesson(session, lesson_id)


@admin_router.put("/{course_id}/lessons/order", response_model=AdminCourseDetailOut)
async def reorder_lessons(
    course_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    lesson_ids: Annotated[list[int], Body(embed=True)],
) -> AdminCourseDetailOut:
    """Put the course's lessons in this order. List every lesson id once."""
    return await course_service.reorder_lessons(session, course_id, lesson_ids)
