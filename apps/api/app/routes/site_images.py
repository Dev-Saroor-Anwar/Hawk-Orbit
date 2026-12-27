from typing import Annotated

from fastapi import APIRouter, Form, Response, UploadFile, status

from app.constants import ALT_TEXT_MAX_LENGTH, SITE_CACHE_SECONDS
from app.dependencies import CurrentAdmin, SessionDep, UploadLimit
from app.schemas.site_image import SiteImageOut, SiteImageSlotOut
from app.services import cache
from app.services import site_images as site_images_service
from app.services.media import parse_crop

public_router = APIRouter(prefix="/site-images", tags=["site images"])
admin_router = APIRouter(prefix="/admin/site-images", tags=["admin: site images"])


@public_router.get("", response_model=dict[str, SiteImageOut])
async def get_site_images(session: SessionDep) -> Response:
    """Images chosen for the website's fixed spots, by spot key. Empty spots are left out."""
    return await cache.respond(
        "site-images",
        dict[str, SiteImageOut],
        lambda: site_images_service.public_images(session),
        seconds=SITE_CACHE_SECONDS,
    )


@admin_router.get("", response_model=list[SiteImageSlotOut])
async def list_site_image_slots(session: SessionDep, _: CurrentAdmin) -> list[SiteImageSlotOut]:
    return await site_images_service.list_slots(session)


@admin_router.put("/{key}", response_model=SiteImageSlotOut, dependencies=[UploadLimit])
async def set_site_image(
    key: str,
    session: SessionDep,
    _: CurrentAdmin,
    photo: UploadFile | None = None,
    gallery_photo_id: Annotated[int | None, Form()] = None,
    alt_text: Annotated[str | None, Form(max_length=ALT_TEXT_MAX_LENGTH)] = None,
    rotate: Annotated[int, Form()] = 0,
    crop_x: Annotated[float | None, Form(ge=0, le=1)] = None,
    crop_y: Annotated[float | None, Form(ge=0, le=1)] = None,
    crop_width: Annotated[float | None, Form(gt=0, le=1)] = None,
    crop_height: Annotated[float | None, Form(gt=0, le=1)] = None,
) -> SiteImageSlotOut:
    """Upload a new image, copy one from the gallery, or update only the alt text.

    ``rotate`` (clockwise: 90, 180 or 270) and the crop (fractions of the turned image)
    apply to the new image, or to the current one if no new image is sent.
    """
    return await site_images_service.set_image(
        session,
        key,
        alt_text=alt_text,
        upload=photo,
        gallery_photo_id=gallery_photo_id,
        rotate=rotate,
        crop=parse_crop(crop_x, crop_y, crop_width, crop_height),
    )


@admin_router.delete("/{key}", status_code=status.HTTP_204_NO_CONTENT)
async def clear_site_image(key: str, session: SessionDep, _: CurrentAdmin) -> None:
    await site_images_service.clear_image(session, key)
