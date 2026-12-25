"""Registration, login, and token-response assembly."""

from sqlmodel import Session, select

from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.user import LoginRequest, TokenResponse, UserCreate, UserRead


def build_token_response(user: User, settings: Settings) -> TokenResponse:
    return TokenResponse(
        user=UserRead.model_validate(user),
        access_token=create_access_token(user.id, user.role, settings),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


def register_customer(
    payload: UserCreate, session: Session, settings: Settings
) -> TokenResponse:
    """Create a CUSTOMER account; role is always forced server-side."""
    existing = session.exec(select(User).where(User.email == payload.email)).first()
    if existing is not None:
        raise AppError(
            409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists."
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.CUSTOMER,
        phone=payload.phone,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return build_token_response(user, settings)


def authenticate(
    payload: LoginRequest, session: Session, settings: Settings
) -> TokenResponse:
    user = session.exec(select(User).where(User.email == payload.email)).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    if not user.is_active:
        raise AppError(403, "ACCOUNT_INACTIVE", "This account is inactive.")
    return build_token_response(user, settings)
