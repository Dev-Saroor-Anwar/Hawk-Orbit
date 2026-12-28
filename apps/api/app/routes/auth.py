from fastapi import APIRouter, HTTPException, Request, Response, status

from app.config import get_settings
from app.constants import ADMIN_TOKEN_TYPE
from app.database import utcnow
from app.dependencies import CurrentAdmin, PasswordPlace, SessionDep, VisitorAddress
from app.models import AdminUser
from app.schemas.auth import (
    AdminOut,
    CodeIn,
    LoginRequest,
    NameIn,
    PasswordChange,
    PasswordIn,
    RecoveryCodes,
    SetPassword,
    TwoStepNeeded,
    TwoStepSetup,
    TwoStepSignIn,
)
from app.services import activity, two_step
from app.services import admins as admin_service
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


async def _sign_in(
    session: SessionDep, request: Request, response: Response, admin: AdminUser
) -> AdminUser:
    admin.last_sign_in_at = utcnow()
    await session.commit()
    await session.refresh(admin)
    await activity.note_request(session, request, admin)
    _set_session_cookie(response, await auth_service.start_session(admin))
    return admin


@router.post("/login", response_model=AdminOut | TwoStepNeeded, dependencies=[PasswordPlace])
async def login(
    body: LoginRequest,
    visitor: VisitorAddress,
    request: Request,
    response: Response,
    session: SessionDep,
) -> AdminUser | TwoStepNeeded:
    """Sign in. With two-step sign-in on, the code comes next, at /auth/login/code."""
    await auth_service.check_address(visitor)
    admin = await auth_service.authenticate(session, body.email, body.password, visitor)
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Wrong email or password"
        )
    if admin.two_step_enabled:
        return TwoStepNeeded(two_step_token=two_step.pending_token(admin))
    return await _sign_in(session, request, response, admin)


@router.post("/login/code", response_model=AdminOut)
async def login_with_code(
    body: TwoStepSignIn,
    visitor: VisitorAddress,
    request: Request,
    response: Response,
    session: SessionDep,
) -> AdminUser:
    """Finish signing in with a code from the authenticator app, or a recovery code."""
    await auth_service.check_address(visitor)
    admin = await two_step.admin_from_pending(session, body.token)
    if admin is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "This took too long. Please sign in again."
        )
    if admin.two_step_enabled:
        await two_step.check_code(session, admin, body.code)
    return await _sign_in(session, request, response, admin)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response) -> None:
    settings = get_settings()
    token = request.cookies.get(settings.session_cookie_name)
    await auth_service.end_session(token, ADMIN_TOKEN_TYPE)
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )


@router.post("/set-password", status_code=status.HTTP_204_NO_CONTENT, dependencies=[PasswordPlace])
async def set_password(
    body: SetPassword, visitor: VisitorAddress, request: Request, session: SessionDep
) -> None:
    """Choose a password with the link an owner made. The admin then signs in with it."""
    await auth_service.check_address(visitor)
    admin = await admin_service.set_password(session, body.token, body.password)
    await activity.note_request(session, request, admin)


@router.get("/me", response_model=AdminOut)
async def me(admin: CurrentAdmin) -> AdminUser:
    return admin


@router.patch("/me", response_model=AdminOut)
async def rename_me(body: NameIn, admin: CurrentAdmin, session: SessionDep) -> AdminUser:
    await admin_service.rename(session, admin, body.name)
    await session.refresh(admin)
    return admin


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT, dependencies=[PasswordPlace])
async def change_password(
    body: PasswordChange, admin: CurrentAdmin, response: Response, session: SessionDep
) -> None:
    """Set a new password. This browser stays signed in, every other one is signed out."""
    await admin_service.change_password(session, admin, body.current_password, body.new_password)
    await session.refresh(admin)
    _set_session_cookie(response, await auth_service.start_session(admin))


@router.post("/two-step/start", response_model=TwoStepSetup, dependencies=[PasswordPlace])
async def start_two_step(
    body: PasswordIn, admin: CurrentAdmin, session: SessionDep
) -> TwoStepSetup:
    """A new secret for the authenticator app. Nothing changes until it is confirmed."""
    await admin_service.confirm_password(admin, body.password)
    secret, uri = await two_step.start(session, admin)
    return TwoStepSetup(secret=secret, uri=uri)


@router.post("/two-step/confirm", response_model=RecoveryCodes)
async def confirm_two_step(body: CodeIn, admin: CurrentAdmin, session: SessionDep) -> RecoveryCodes:
    """Turn two-step sign-in on with a first code from the app."""
    return RecoveryCodes(codes=await two_step.finish(session, admin, body.code))


@router.post("/two-step/off", status_code=status.HTTP_204_NO_CONTENT, dependencies=[PasswordPlace])
async def turn_off_two_step(body: PasswordIn, admin: CurrentAdmin, session: SessionDep) -> None:
    await admin_service.confirm_password(admin, body.password)
    two_step.turn_off(admin)
    await session.commit()
