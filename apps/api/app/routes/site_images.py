from typing import Annotated

from fastapi import APIRouter, Form, UploadFile, status

from app.constants import ALT_TEXT_MAX_LENGTH
from app.dependencies import CurrentAdmin, SessionDep
from app.schemas.site_image import SiteImageOut, SiteImageSlotOut
from app.services import site_images as site_images_service

public_router = APIRouter(prefix="/site-images", tags=["site images"])
admin_router = APIRouter(prefix="/admin/site-images", tags=["admin: site images"])


@public_router.get("", response_model=dict[str, SiteImageOut])
async def get_site_images(session: SessionDep) -> dict[str, SiteImageOut]:
    """Images chosen for the website's fixed spots, by spot key. Empty spots are left out."""
    return await site_images_service.public_images(session)


@admin_router.get("", response_model=list[SiteImageSlotOut])
async def list_site_image_slots(session: SessionDep, _: CurrentAdmin) -> list[SiteImageSlotOut]:
    return await site_images_service.list_slots(session)


@admin_router.put("/{key}", response_model=SiteImageSlotOut)
async def set_site_image(
    key: str,
    session: SessionDep,
    _: CurrentAdmin,
    photo: UploadFile | None = None,
    gallery_photo_id: Annotated[int | None, Form()] = None,
    alt_text: Annotated[str | None, Form(max_length=ALT_TEXT_MAX_LENGTH)] = None,
) -> SiteImageSlotOut:
    """Upload a new image, copy one from the gallery, or update only the alt text."""
    return await site_images_service.set_image(
        session, key, alt_text=alt_text, upload=photo, gallery_photo_id=gallery_photo_id
    )


@admin_router.delete("/{key}", status_code=status.HTTP_204_NO_CONTENT)
async def clear_site_image(key: str, session: SessionDep, _: CurrentAdmin) -> None:
    await site_images_service.clear_image(session, key)
