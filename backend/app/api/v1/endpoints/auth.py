"""Authentication endpoints: register, login, and current profile."""

from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, SessionDep, SettingsDep
from app.schemas.user import LoginRequest, TokenResponse, UserCreate, UserRead
from app.services.auth_service import authenticate, register_customer

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED
)
def register(
    payload: UserCreate,
    session: SessionDep,
    settings: SettingsDep,
) -> TokenResponse:
    return register_customer(payload, session, settings)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    session: SessionDep,
    settings: SettingsDep,
) -> TokenResponse:
    return authenticate(payload, session, settings)


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser) -> UserRead:
    return UserRead.model_validate(user)
