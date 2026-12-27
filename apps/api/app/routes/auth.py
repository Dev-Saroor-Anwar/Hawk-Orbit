from fastapi import APIRouter, HTTPException, Response, status

from app.config import get_settings
from app.dependencies import CurrentAdmin, SessionDep, VisitorAddress
from app.models import AdminUser
from app.schemas.auth import AdminOut, LoginRequest
from app.services import auth as auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=settings.session_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


@router.post("/login", response_model=AdminOut)
async def login(
    body: LoginRequest, visitor: VisitorAddress, response: Response, session: SessionDep
) -> AdminUser:
    await auth_service.check_address(visitor)
    admin = await auth_service.authenticate(session, body.email, body.password)
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong email or password"
        )
    _set_session_cookie(response, auth_service.create_session_token(admin.id))
    return admin


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )


@router.get("/me", response_model=AdminOut)
async def me(admin: CurrentAdmin) -> AdminUser:
    return admin
