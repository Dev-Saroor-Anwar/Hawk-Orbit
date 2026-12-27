from datetime import date
from typing import Annotated

from fastapi import APIRouter, Form, Query, Response, UploadFile, status

from app.constants import (
    ALBUM_TITLE_MAX_LENGTH,
    ALT_TEXT_MAX_LENGTH,
    CACHED_PHOTO_LIMITS,
    CAPTION_MAX_LENGTH,
    CATEGORY_NAME_MAX_LENGTH,
    DESCRIPTION_MAX_LENGTH,
    GALLERY_CACHE_SECONDS,
    GALLERY_PAGE_MAX,
    PROGRAMME_MAX_LENGTH,
)
from app.dependencies import CurrentAdmin, IdempotencyKey, SessionDep, UploadLimit
from app.routes.jobs import job_out
from app.schemas.gallery import (
    AlbumDetailOut,
    AlbumInput,
    AlbumOut,
    CategoryInput,
    CategoryOut,
    PhotoInput,
    PhotoOut,
)
from app.schemas.job import JobOut
from app.services import cache
from app.services import gallery as gallery_service
from app.services import gallery_albums as album_service
from app.services.media import parse_crop

public_router = APIRouter(prefix="/gallery", tags=["gallery"])
admin_router = APIRouter(prefix="/admin/gallery", tags=["admin: gallery"])

Limit = Annotated[int, Query(ge=1, le=GALLERY_PAGE_MAX)]
Offset = Annotated[int, Query(ge=0)]

# Form fields shared by photo create and update
CategoryIdField = Annotated[int | None, Form()]
AlbumIdField = Annotated[int | None, Form()]
CaptionField = Annotated[str, Form(max_length=CAPTION_MAX_LENGTH)]
DescriptionField = Annotated[str, Form(max_length=DESCRIPTION_MAX_LENGTH)]
AltTextField = Annotated[str, Form(max_length=ALT_TEXT_MAX_LENGTH)]
ProgrammeField = Annotated[str, Form(max_length=PROGRAMME_MAX_LENGTH)]
TakenOnField = Annotated[date | None, Form()]
BoolField = Annotated[bool, Form()]
IntField = Annotated[int, Form()]


# Public


@public_router.get("/categories", response_model=list[CategoryOut])
async def list_public_categories(session: SessionDep) -> Response:
    """Categories that have at least one published photo."""
    return await cache.respond(
        "gallery-categories",
        list[CategoryOut],
        lambda: gallery_service.list_categories(session, published_only=True),
        seconds=GALLERY_CACHE_SECONDS,
    )


@public_router.get("/photos", response_model=list[PhotoOut])
async def list_public_photos(
    session: SessionDep,
    category: str | None = None,
    featured: bool = False,
    limit: Limit = 100,
    offset: Offset = 0,
) -> list[PhotoOut] | Response:
    async def load() -> list[PhotoOut]:
        photos = await gallery_service.list_photos(
            session,
            published_only=True,
            category_slug=category,
            featured_only=featured,
            limit=limit,
            offset=offset,
        )
        return [gallery_service.photo_out(photo) for photo in photos]

    if category is not None or offset or limit not in CACHED_PHOTO_LIMITS:
        return await load()
    name = f"photos:{'featured' if featured else 'all'}:{limit}"
    return await cache.respond(name, list[PhotoOut], load, seconds=GALLERY_CACHE_SECONDS)


@public_router.get("/albums", response_model=list[AlbumOut])
async def list_public_albums(session: SessionDep) -> Response:
    """Published albums that have at least one published photo, newest event first."""
    return await cache.respond(
        "albums",
        list[AlbumOut],
        lambda: album_service.list_albums(session, published_only=True),
        seconds=GALLERY_CACHE_SECONDS,
    )


@public_router.get("/albums/{slug}", response_model=AlbumDetailOut)
async def get_public_album(slug: str, session: SessionDep) -> Response:
    return await cache.respond(
        f"album:{slug}",
        AlbumDetailOut,
        lambda: album_service.public_album(session, slug),
        seconds=GALLERY_CACHE_SECONDS,
    )


# Admin: categories


@admin_router.get("/categories", response_model=list[CategoryOut])
async def list_categories(session: SessionDep, _: CurrentAdmin) -> list[CategoryOut]:
    return await gallery_service.list_categories(session)


@admin_router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    session: SessionDep,
    _: CurrentAdmin,
    name: Annotated[str, Form(max_length=CATEGORY_NAME_MAX_LENGTH)],
    description: DescriptionField = "",
    sort_order: IntField = 0,
) -> CategoryOut:
    category = await gallery_service.create_category(
        session, CategoryInput(name, description, sort_order)
    )
    return gallery_service.category_out(category)


@admin_router.put("/categories/{category_id}", response_model=CategoryOut)
async def update_category(
    category_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    name: Annotated[str, Form(max_length=CATEGORY_NAME_MAX_LENGTH)],
    description: DescriptionField = "",
    sort_order: IntField = 0,
) -> CategoryOut:
    category = await gallery_service.update_category(
        session, category_id, CategoryInput(name, description, sort_order)
    )
    return gallery_service.category_out(category)


@admin_router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(category_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    """Delete a category. Its photos are kept, without a category."""
    await gallery_service.delete_category(session, category_id)


# Admin: photos


@admin_router.get("/photos", response_model=list[PhotoOut])
async def list_photos(
    session: SessionDep,
    _: CurrentAdmin,
    category_id: int | None = None,
    album_id: int | None = None,
    limit: Limit = GALLERY_PAGE_MAX,
    offset: Offset = 0,
) -> list[PhotoOut]:
    photos = await gallery_service.list_photos(
        session, category_id=category_id, album_id=album_id, limit=limit, offset=offset
    )
    return [gallery_service.photo_out(photo) for photo in photos]


@admin_router.get("/photos/{photo_id}", response_model=PhotoOut)
async def get_photo(photo_id: int, session: SessionDep, _: CurrentAdmin) -> PhotoOut:
    return gallery_service.photo_out(await gallery_service.get_photo_or_404(session, photo_id))


@admin_router.post(
    "/photos",
    response_model=PhotoOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[UploadLimit],
)
async def upload_photo(
    session: SessionDep,
    _: CurrentAdmin,
    photo: UploadFile,
    category_id: CategoryIdField = None,
    caption: CaptionField = "",
    description: DescriptionField = "",
    alt_text: AltTextField = "",
    programme: ProgrammeField = "",
    taken_on: TakenOnField = None,
    is_featured: BoolField = False,
    is_published: BoolField = True,
    sort_order: IntField = 0,
    album_id: AlbumIdField = None,
) -> PhotoOut:
    """Upload one photo and wait until it is processed."""
    data = PhotoInput(
        category_id,
        caption,
        description,
        alt_text,
        programme,
        taken_on,
        is_featured,
        is_published,
        sort_order,
        album_id,
    )
    return gallery_service.photo_out(await gallery_service.create_photo(session, data, photo))


@admin_router.post(
    "/photos/jobs",
    response_model=JobOut,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[UploadLimit],
)
async def upload_photo_later(
    session: SessionDep,
    admin: CurrentAdmin,
    photo: UploadFile,
    category_id: CategoryIdField = None,
    caption: CaptionField = "",
    description: DescriptionField = "",
    alt_text: AltTextField = "",
    programme: ProgrammeField = "",
    taken_on: TakenOnField = None,
    is_featured: BoolField = False,
    is_published: BoolField = True,
    sort_order: IntField = 0,
    album_id: AlbumIdField = None,
    idempotency_key: IdempotencyKey = None,
) -> JobOut:
    """Upload one photo and process it in the background. Answers at once with a job; its
    progress is at /admin/jobs. The admin panel sends several of these in a row. Sending
    the same Idempotency-Key again returns the first job instead of adding the photo twice."""
    data = PhotoInput(
        category_id,
        caption,
        description,
        alt_text,
        programme,
        taken_on,
        is_featured,
        is_published,
        sort_order,
        album_id,
    )
    job = await gallery_service.create_photo_later(
        session, data, photo, admin_id=admin.id, key=idempotency_key
    )
    return job_out(job)


@admin_router.put("/photos/{photo_id}", response_model=PhotoOut)
async def update_photo(
    photo_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    category_id: CategoryIdField = None,
    caption: CaptionField = "",
    description: DescriptionField = "",
    alt_text: AltTextField = "",
    programme: ProgrammeField = "",
    taken_on: TakenOnField = None,
    is_featured: BoolField = False,
    is_published: BoolField = True,
    sort_order: IntField = 0,
    album_id: AlbumIdField = None,
) -> PhotoOut:
    """Replace a photo's details. To change the image, use the image route below."""
    data = PhotoInput(
        category_id,
        caption,
        description,
        alt_text,
        programme,
        taken_on,
        is_featured,
        is_published,
        sort_order,
        album_id,
    )
    return gallery_service.photo_out(await gallery_service.update_photo(session, photo_id, data))


@admin_router.put("/photos/{photo_id}/image", response_model=PhotoOut, dependencies=[UploadLimit])
async def edit_photo_image(
    photo_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    photo: UploadFile | None = None,
    rotate: Annotated[int, Form()] = 0,
    crop_x: Annotated[float | None, Form(ge=0, le=1)] = None,
    crop_y: Annotated[float | None, Form(ge=0, le=1)] = None,
    crop_width: Annotated[float | None, Form(gt=0, le=1)] = None,
    crop_height: Annotated[float | None, Form(gt=0, le=1)] = None,
) -> PhotoOut:
    """Replace, turn or crop a photo's image, keeping its caption and other details.

    ``rotate`` turns clockwise in degrees (90, 180 or 270). The crop is given as fractions
    of the turned image. Send all four crop fields, or none.
    """
    crop = parse_crop(crop_x, crop_y, crop_width, crop_height)
    edited = await gallery_service.edit_photo_image(
        session, photo_id, upload=photo, rotate=rotate, crop=crop
    )
    return gallery_service.photo_out(edited)


@admin_router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_photo(photo_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    await gallery_service.delete_photo(session, photo_id)


# Admin: albums

AlbumTitleField = Annotated[str, Form(max_length=ALBUM_TITLE_MAX_LENGTH)]
EventDateField = Annotated[date | None, Form()]
CoverPhotoField = Annotated[int | None, Form()]


@admin_router.get("/albums", response_model=list[AlbumOut])
async def list_albums(session: SessionDep, _: CurrentAdmin) -> list[AlbumOut]:
    return await album_service.list_albums(session)


@admin_router.get("/albums/{album_id}", response_model=AlbumDetailOut)
async def get_album(album_id: int, session: SessionDep, _: CurrentAdmin) -> AlbumDetailOut:
    return await album_service.album_detail(session, album_id)


@admin_router.post("/albums", response_model=AlbumDetailOut, status_code=status.HTTP_201_CREATED)
async def create_album(
    session: SessionDep,
    _: CurrentAdmin,
    title: AlbumTitleField,
    description: DescriptionField = "",
    event_date: EventDateField = None,
    is_published: BoolField = True,
    sort_order: IntField = 0,
) -> AlbumDetailOut:
    data = AlbumInput(title, description, event_date, None, is_published, sort_order)
    return await album_service.create_album(session, data)


@admin_router.put("/albums/{album_id}", response_model=AlbumDetailOut)
async def update_album(
    album_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    title: AlbumTitleField,
    description: DescriptionField = "",
    event_date: EventDateField = None,
    cover_photo_id: CoverPhotoField = None,
    is_published: BoolField = True,
    sort_order: IntField = 0,
) -> AlbumDetailOut:
    """Replace an album's details. Leave out cover_photo_id to use the first photo."""
    data = AlbumInput(title, description, event_date, cover_photo_id, is_published, sort_order)
    return await album_service.update_album(session, album_id, data)


@admin_router.delete("/albums/{album_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_album(album_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    """Delete an album. Its photos stay in the gallery."""
    await album_service.delete_album(session, album_id)


@admin_router.post("/albums/{album_id}/photos", response_model=AlbumDetailOut)
async def add_album_photos(
    album_id: int,
    session: SessionDep,
    _: CurrentAdmin,
    photo_ids: Annotated[list[int], Form()],
) -> AlbumDetailOut:
    """Move existing gallery photos into this album."""
    return await album_service.add_photos(session, album_id, photo_ids)


@admin_router.delete("/albums/{album_id}/photos/{photo_id}", response_model=AlbumDetailOut)
async def remove_album_photo(
    album_id: int, photo_id: int, session: SessionDep, _: CurrentAdmin
) -> AlbumDetailOut:
    """Take a photo out of this album. The photo stays in the gallery."""
    return await album_service.remove_photo(session, album_id, photo_id)
