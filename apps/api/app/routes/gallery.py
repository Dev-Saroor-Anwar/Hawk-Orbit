from datetime import date
from typing import Annotated

from fastapi import APIRouter, Form, Query, UploadFile, status

from app.constants import (
    ALT_TEXT_MAX_LENGTH,
    CAPTION_MAX_LENGTH,
    CATEGORY_NAME_MAX_LENGTH,
    DESCRIPTION_MAX_LENGTH,
    GALLERY_PAGE_MAX,
    PROGRAMME_MAX_LENGTH,
)
from app.dependencies import CurrentAdmin, SessionDep
from app.schemas.gallery import CategoryInput, CategoryOut, PhotoInput, PhotoOut
from app.services import gallery as gallery_service

public_router = APIRouter(prefix="/gallery", tags=["gallery"])
admin_router = APIRouter(prefix="/admin/gallery", tags=["admin: gallery"])

Limit = Annotated[int, Query(ge=1, le=GALLERY_PAGE_MAX)]
Offset = Annotated[int, Query(ge=0)]

# Form fields shared by photo create and update
CategoryIdField = Annotated[int | None, Form()]
CaptionField = Annotated[str, Form(max_length=CAPTION_MAX_LENGTH)]
DescriptionField = Annotated[str, Form(max_length=DESCRIPTION_MAX_LENGTH)]
AltTextField = Annotated[str, Form(max_length=ALT_TEXT_MAX_LENGTH)]
ProgrammeField = Annotated[str, Form(max_length=PROGRAMME_MAX_LENGTH)]
TakenOnField = Annotated[date | None, Form()]
BoolField = Annotated[bool, Form()]
IntField = Annotated[int, Form()]


# Public


@public_router.get("/categories", response_model=list[CategoryOut])
async def list_public_categories(session: SessionDep) -> list[CategoryOut]:
    """Categories that have at least one published photo."""
    return await gallery_service.list_categories(session, published_only=True)


@public_router.get("/photos", response_model=list[PhotoOut])
async def list_public_photos(
    session: SessionDep,
    category: str | None = None,
    featured: bool = False,
    limit: Limit = 100,
    offset: Offset = 0,
) -> list[PhotoOut]:
    photos = await gallery_service.list_photos(
        session,
        published_only=True,
        category_slug=category,
        featured_only=featured,
        limit=limit,
        offset=offset,
    )
    return [gallery_service.photo_out(photo) for photo in photos]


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
    limit: Limit = GALLERY_PAGE_MAX,
    offset: Offset = 0,
) -> list[PhotoOut]:
    photos = await gallery_service.list_photos(
        session, category_id=category_id, limit=limit, offset=offset
    )
    return [gallery_service.photo_out(photo) for photo in photos]


@admin_router.get("/photos/{photo_id}", response_model=PhotoOut)
async def get_photo(photo_id: int, session: SessionDep, _: CurrentAdmin) -> PhotoOut:
    return gallery_service.photo_out(await gallery_service.get_photo_or_404(session, photo_id))


@admin_router.post("/photos", response_model=PhotoOut, status_code=status.HTTP_201_CREATED)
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
) -> PhotoOut:
    """Upload one photo. The admin panel sends several of these in a row for a batch."""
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
    )
    return gallery_service.photo_out(await gallery_service.create_photo(session, data, photo))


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
) -> PhotoOut:
    """Replace a photo's details. The image itself can't be changed: upload a new one instead."""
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
    )
    return gallery_service.photo_out(await gallery_service.update_photo(session, photo_id, data))


@admin_router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_photo(photo_id: int, session: SessionDep, _: CurrentAdmin) -> None:
    await gallery_service.delete_photo(session, photo_id)
