"""Course categories, courses and their video lessons, as admins manage them and
visitors browse them."""

import asyncio

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import exists, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import get_settings
from app.constants import (
    COURSE_ACCESS_MONTHS_MAX,
    COURSE_COVER_FOLDER,
    COURSE_COVER_MAX_SIZE,
    COURSE_PRICE_MAX_INR,
    LESSON_DURATION_MAX_MINUTES,
    LESSON_VIDEO_NAME_MAX_LENGTH,
)
from app.models import Course, CourseCategory, Enrollment, Lesson, Payment
from app.schemas.course import (
    AdminCourseDetailOut,
    AdminLessonOut,
    CourseCategoryInput,
    CourseCategoryOut,
    CourseCategoryRef,
    CourseDetailOut,
    CourseInput,
    CourseOut,
    LessonInput,
    LessonOut,
    Video,
    VideoFileOut,
)
from app.services import private_files
from app.services.access import is_active
from app.services.file_cleanup import delete_later
from app.services.gallery import invalid, not_found, slugify
from app.services.media import media_url, save_image
from app.services.private_videos import preview_path, save_video, stream_path
from app.services.video import parse_video_url

CATEGORY_ORDER = (CourseCategory.sort_order, CourseCategory.name)
COURSE_ORDER = (Course.sort_order, Course.id.desc())


# Categories


def category_out(category: CourseCategory, course_count: int = 0) -> CourseCategoryOut:
    return CourseCategoryOut(
        id=category.id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        sort_order=category.sort_order,
        course_count=course_count,
    )


async def list_categories(
    session: AsyncSession, published_only: bool = False
) -> list[CourseCategoryOut]:
    """Categories with their course counts. Public lists only count published courses and
    leave out empty categories."""
    count_query = select(Course.category_id, func.count()).group_by(Course.category_id)
    if published_only:
        count_query = count_query.where(Course.is_published.is_(True))
    counts = {category_id: count for category_id, count in await session.execute(count_query)}
    categories = await session.scalars(select(CourseCategory).order_by(*CATEGORY_ORDER))
    result = [category_out(c, counts.get(c.id, 0)) for c in categories]
    if published_only:
        result = [c for c in result if c.course_count > 0]
    return result


async def get_category_or_404(session: AsyncSession, category_id: int) -> CourseCategory:
    category = await session.get(CourseCategory, category_id)
    if category is None:
        raise not_found("Category")
    return category


async def _unique_slug(
    session: AsyncSession, model: type, text: str, fallback: str, exclude_id: int | None = None
) -> str:
    base = slugify(text, fallback=fallback)
    slug, n = base, 2
    while True:
        query = select(model.id).where(model.slug == slug)
        if exclude_id is not None:
            query = query.where(model.id != exclude_id)
        if await session.scalar(query) is None:
            return slug
        slug, n = f"{base}-{n}", n + 1


async def _check_category_name_free(
    session: AsyncSession, name: str, exclude_id: int | None = None
) -> None:
    query = select(CourseCategory.id).where(func.lower(CourseCategory.name) == name.lower())
    if exclude_id is not None:
        query = query.where(CourseCategory.id != exclude_id)
    if await session.scalar(query) is not None:
        raise invalid("A category with this name already exists.")


async def save_category(
    session: AsyncSession, data: CourseCategoryInput, category_id: int | None = None
) -> CourseCategoryOut:
    """Create a category, or update the one with ``category_id``."""
    name = data.name.strip()
    if not name:
        raise invalid("Category name is required.")
    await _check_category_name_free(session, name, exclude_id=category_id)
    if category_id is None:
        category = CourseCategory(name="")
    else:
        category = await get_category_or_404(session, category_id)
    if name != category.name:
        category.slug = await _unique_slug(
            session, CourseCategory, name, "category", exclude_id=category_id
        )
    if category_id is None:
        session.add(category)
    category.name = name
    category.description = data.description.strip()
    category.sort_order = data.sort_order
    await session.commit()
    await session.refresh(category)
    count = await session.scalar(select(func.count()).where(Course.category_id == category.id))
    return category_out(category, count or 0)


async def delete_category(session: AsyncSession, category_id: int) -> None:
    """Delete a category. Its courses are kept, without a category."""
    category = await get_category_or_404(session, category_id)
    await session.execute(
        update(Course).where(Course.category_id == category_id).values(category_id=None)
    )
    await session.delete(category)
    await session.commit()


# Courses


def _published_lessons(course: Course) -> list[Lesson]:
    return [lesson for lesson in course.lessons if lesson.is_published]


def course_out(course: Course) -> CourseOut:
    lessons = _published_lessons(course)
    category = course.category
    return CourseOut(
        id=course.id,
        title=course.title,
        slug=course.slug,
        summary=course.summary,
        instructor=course.instructor,
        level=course.level,
        language=course.language,
        cover_url=media_url(course.cover_path),
        price_inr=course.price_inr,
        access_months=course.access_months,
        renewal_price_inr=course.renewal_price_inr,
        category=CourseCategoryRef(id=category.id, name=category.name, slug=category.slug)
        if category
        else None,
        lesson_count=len(lessons),
        total_minutes=sum(lesson.duration_minutes for lesson in lessons),
        is_published=course.is_published,
        sort_order=course.sort_order,
        updated_at=course.updated_at,
    )


def lesson_video(
    lesson: Lesson, preview: bool = False, student_id: int | None = None
) -> Video | None:
    """How to play a lesson. An uploaded file gets a link with a token that runs out
    after a few hours, or, on the public page, the lasting link for preview lessons."""
    if lesson.video_path:
        path = preview_path(lesson.id) if preview else stream_path(lesson.id, student_id)
        return Video(provider="upload", embed_url=path)
    return parse_video_url(lesson.video_url)


def lesson_out(
    lesson: Lesson, with_video: bool, preview: bool = False, student_id: int | None = None
) -> LessonOut:
    return LessonOut(
        id=lesson.id,
        title=lesson.title,
        description=lesson.description,
        duration_minutes=lesson.duration_minutes,
        is_preview=lesson.is_preview,
        video=lesson_video(lesson, preview, student_id) if with_video else None,
    )


def admin_lesson_out(lesson: Lesson) -> AdminLessonOut:
    video_file = None
    if lesson.video_path:
        video_file = VideoFileOut(
            name=lesson.video_name or "video", size_bytes=lesson.video_size or 0
        )
    return AdminLessonOut(
        **lesson_out(lesson, with_video=True).model_dump(),
        video_url=lesson.video_url,
        video_file=video_file,
        is_published=lesson.is_published,
        sort_order=lesson.sort_order,
    )


def _with_lessons():
    return selectinload(Course.lessons)


async def list_courses(
    session: AsyncSession, published_only: bool = False, category_slug: str | None = None
) -> list[CourseOut]:
    query = select(Course).options(_with_lessons()).order_by(*COURSE_ORDER)
    if published_only:
        query = query.where(Course.is_published.is_(True))
    if category_slug:
        query = query.join(Course.category).where(CourseCategory.slug == category_slug)
    return [course_out(course) for course in (await session.scalars(query)).unique()]


async def get_course_or_404(session: AsyncSession, course_id: int) -> Course:
    course = await session.scalar(
        select(Course).where(Course.id == course_id).options(_with_lessons())
    )
    if course is None:
        raise not_found("Course")
    return course


async def get_course_by_slug(session: AsyncSession, slug: str) -> Course:
    """A course, hidden or not. Check who is asking before showing a hidden one."""
    course = await session.scalar(
        select(Course).where(Course.slug == slug).options(_with_lessons())
    )
    if course is None:
        raise not_found("Course")
    return course


async def get_published_course_by_slug(session: AsyncSession, slug: str) -> Course:
    course = await get_course_by_slug(session, slug)
    if not course.is_published:
        raise not_found("Course")
    return course


async def public_course(session: AsyncSession, slug: str) -> CourseDetailOut:
    """A published course with its lesson list. Only preview lessons carry their video."""
    course = await get_published_course_by_slug(session, slug)
    return CourseDetailOut(
        **course_out(course).model_dump(),
        description=course.description,
        lessons=[
            lesson_out(lesson, lesson.is_preview, preview=True)
            for lesson in _published_lessons(course)
        ],
        payments_enabled=get_settings().payments_enabled,
    )


async def admin_course(session: AsyncSession, course_id: int) -> AdminCourseDetailOut:
    course = await get_course_or_404(session, course_id)
    enrollments = await session.scalar(
        select(func.count()).where(Enrollment.course_id == course.id)
    )
    return AdminCourseDetailOut(
        **course_out(course).model_dump(),
        description=course.description,
        outcome=course.outcome,
        category_id=course.category_id,
        lessons=[admin_lesson_out(lesson) for lesson in course.lessons],
        enrollment_count=enrollments or 0,
        video_uploads_enabled=get_settings().video_uploads_enabled,
        max_video_upload_mb=get_settings().max_video_upload_mb,
    )


def _has_file(upload: UploadFile | None) -> bool:
    return upload is not None and bool(upload.filename)


async def _address_in_use(session: AsyncSession, course: Course) -> bool:
    """Whether people may have links to the course. Its address then stays, whatever its
    new title, so links and payments under way keep working."""
    if course.id is None:
        return False
    if course.is_published:
        return True
    return bool(
        await session.scalar(
            select(
                or_(
                    exists().where(Enrollment.course_id == course.id),
                    exists().where(Payment.course_id == course.id),
                )
            )
        )
    )


async def _apply_course(session: AsyncSession, course: Course, data: CourseInput) -> None:
    title = data.title.strip()
    if not title:
        raise invalid("Course title is required.")
    if data.category_id is not None:
        await get_category_or_404(session, data.category_id)
    if not 0 <= data.price_inr <= COURSE_PRICE_MAX_INR:
        raise invalid("Enter a price of 0 or more. Use 0 for a free course.")
    if not 0 <= data.access_months <= COURSE_ACCESS_MONTHS_MAX:
        raise invalid("Enter how many months a purchase lasts, or 0 for no time limit.")
    if not 0 <= data.renewal_price_inr <= COURSE_PRICE_MAX_INR:
        raise invalid("Enter a renewal price of 0 or more.")
    if title != course.title and not await _address_in_use(session, course):
        course.slug = await _unique_slug(session, Course, title, "course", exclude_id=course.id)
    course.title = title
    course.category_id = data.category_id
    course.summary = data.summary.strip()
    course.description = data.description.strip()
    course.outcome = data.outcome.strip()
    course.instructor = data.instructor.strip()
    course.level = data.level.strip()
    course.language = data.language.strip()
    course.price_inr = data.price_inr
    course.access_months = data.access_months
    course.renewal_price_inr = data.renewal_price_inr
    course.is_published = data.is_published
    course.sort_order = data.sort_order


async def create_course(
    session: AsyncSession, data: CourseInput, cover: UploadFile | None
) -> AdminCourseDetailOut:
    course = Course(title="")
    await _apply_course(session, course, data)
    if _has_file(cover):
        course.cover_path = await save_image(cover, COURSE_COVER_FOLDER, COURSE_COVER_MAX_SIZE)
    session.add(course)
    await session.commit()
    return await admin_course(session, course.id)


async def update_course(
    session: AsyncSession,
    course_id: int,
    data: CourseInput,
    cover: UploadFile | None,
    remove_cover: bool = False,
) -> AdminCourseDetailOut:
    course = await get_course_or_404(session, course_id)
    await _apply_course(session, course, data)
    old_cover = None
    if _has_file(cover):
        old_cover = course.cover_path
        course.cover_path = await save_image(cover, COURSE_COVER_FOLDER, COURSE_COVER_MAX_SIZE)
    elif remove_cover:
        old_cover, course.cover_path = course.cover_path, None
    await delete_later(session, media=[old_cover])
    await session.commit()
    session.expire_all()
    return await admin_course(session, course_id)


async def _paying_students(session: AsyncSession, course: Course) -> int:
    """How many students bought this course and still have access to it."""
    enrollments = await session.scalars(
        select(Enrollment).where(
            Enrollment.course_id == course.id,
            exists().where(
                Payment.course_id == course.id,
                Payment.student_id == Enrollment.student_id,
                Payment.status == "paid",
            ),
        )
    )
    return sum(is_active(enrollment, course=course) for enrollment in enrollments.unique())


async def delete_course(session: AsyncSession, course_id: int) -> None:
    """Delete a course and its lessons. Certificates already issued stay valid. Refused
    while students who paid for it can still watch."""
    course = await get_course_or_404(session, course_id)
    paying = await _paying_students(session, course)
    if paying:
        who = "1 student who paid" if paying == 1 else f"{paying} students who paid"
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"{who} can still watch this course, so it can't be deleted. Turn off "
            '"Show on the website" to hide it from everyone else, or remove those '
            "students from the course first.",
        )
    cover = course.cover_path
    videos = [lesson.video_path for lesson in course.lessons]
    await session.delete(course)
    await delete_later(session, media=[cover], private=videos)
    await session.commit()


# Lessons


def _clean_lesson(data: LessonInput, has_file: bool) -> LessonInput:
    title = data.title.strip()
    if not title:
        raise invalid("Lesson title is required.")
    url = data.video_url.strip()
    if has_file:
        # The uploaded file plays; a link alongside it is dropped.
        url = ""
    elif not url:
        raise invalid("Upload a video file or paste a video link.")
    elif parse_video_url(url) is None:
        raise invalid(
            "Paste a YouTube, Vimeo or Google Drive link, or a direct link to a video file "
            "(.mp4 or .webm) that starts with https://."
        )
    if not 0 <= data.duration_minutes <= LESSON_DURATION_MAX_MINUTES:
        raise invalid("Enter the length in minutes.")
    return LessonInput(
        title=title,
        video_url=url,
        description=data.description.strip(),
        duration_minutes=data.duration_minutes,
        is_preview=data.is_preview,
        is_published=data.is_published,
    )


async def _get_lesson_or_404(session: AsyncSession, lesson_id: int) -> Lesson:
    lesson = await session.get(Lesson, lesson_id)
    if lesson is None:
        raise not_found("Lesson")
    return lesson


async def _store_video(lesson: Lesson, video: UploadFile) -> None:
    path, content_type, size = await save_video(video)
    lesson.video_path = path
    lesson.video_type = content_type
    lesson.video_size = size
    lesson.video_name = (video.filename or "video")[-LESSON_VIDEO_NAME_MAX_LENGTH:]


def _clear_video(lesson: Lesson) -> str | None:
    old = lesson.video_path
    lesson.video_path = lesson.video_type = lesson.video_size = lesson.video_name = None
    return old


async def add_lesson(
    session: AsyncSession, course_id: int, data: LessonInput, video: UploadFile | None = None
) -> AdminCourseDetailOut:
    course = await get_course_or_404(session, course_id)
    clean = _clean_lesson(data, _has_file(video))
    last = max((lesson.sort_order for lesson in course.lessons), default=-1)
    lesson = Lesson(course_id=course.id, sort_order=last + 1, **clean.__dict__)
    if _has_file(video):
        await _store_video(lesson, video)
    session.add(lesson)
    try:
        await session.commit()
    except Exception:
        await asyncio.to_thread(private_files.delete, lesson.video_path)
        raise
    session.expire_all()
    return await admin_course(session, course_id)


async def update_lesson(
    session: AsyncSession,
    lesson_id: int,
    data: LessonInput,
    video: UploadFile | None = None,
    remove_video: bool = False,
) -> AdminCourseDetailOut:
    """Change a lesson. A new file replaces the old one; ``remove_video`` switches the
    lesson back to its link."""
    lesson = await _get_lesson_or_404(session, lesson_id)
    course_id = lesson.course_id
    keeps_file = bool(lesson.video_path) and not remove_video
    clean = _clean_lesson(data, _has_file(video) or keeps_file)
    old_video = None
    if _has_file(video):
        old_video = _clear_video(lesson)
        await _store_video(lesson, video)
    elif remove_video:
        old_video = _clear_video(lesson)
    for field, value in clean.__dict__.items():
        setattr(lesson, field, value)
    await delete_later(session, private=[old_video])
    await session.commit()
    session.expire_all()
    return await admin_course(session, course_id)


async def delete_lesson(session: AsyncSession, lesson_id: int) -> AdminCourseDetailOut:
    lesson = await _get_lesson_or_404(session, lesson_id)
    course_id = lesson.course_id
    video = lesson.video_path
    await session.delete(lesson)
    await delete_later(session, private=[video])
    await session.commit()
    session.expire_all()
    return await admin_course(session, course_id)


async def reorder_lessons(
    session: AsyncSession, course_id: int, lesson_ids: list[int]
) -> AdminCourseDetailOut:
    """Put a course's lessons in the given order. Every lesson must be listed once."""
    course = await get_course_or_404(session, course_id)
    by_id = {lesson.id: lesson for lesson in course.lessons}
    if sorted(lesson_ids) != sorted(by_id):
        raise invalid("List every lesson of this course once.")
    for position, lesson_id in enumerate(lesson_ids):
        by_id[lesson_id].sort_order = position
    await session.commit()
    session.expire_all()
    return await admin_course(session, course_id)
