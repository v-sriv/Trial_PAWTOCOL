"""Reusable authentication and role-based authorization dependencies."""

from collections.abc import Callable
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.db.session import get_session
from app.models.enums import UserRole
from app.models.user import User

# auto_error=False lets us return the contract's standard error envelope for missing tokens.
bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User:
    """Resolve the bearer token to an active User row; DB role is authoritative."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(401, "UNAUTHENTICATED", "Authentication is required.")

    invalid = AppError(401, "UNAUTHENTICATED", "Invalid or expired access token.")
    try:
        claims = decode_access_token(credentials.credentials, settings)
        user_id = UUID(str(claims["sub"]))
        claim_role = UserRole(str(claims["role"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        raise invalid from None

    user = session.get(User, user_id)
    if user is None or not user.is_active or user.role != claim_role:
        raise invalid
    return user


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User | None:
    """Resolve a bearer token when present; anonymous access is allowed otherwise."""
    if credentials is None:
        return None
    return get_current_user(credentials, session, settings)


def require_roles(*roles: UserRole) -> Callable[[User], User]:
    """Enforce server-side role authorization (AGENT.md section 6)."""

    def dependency(user: Annotated[User, Depends(get_current_user)]) -> User:
        if user.role not in roles:
            raise AppError(
                403, "FORBIDDEN", "You do not have permission to perform this action."
            )
        return user

    return dependency


SessionDep = Annotated[Session, Depends(get_session)]
SettingsDep = Annotated[Settings, Depends(get_settings)]
CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]
CustomerUser = Annotated[User, Depends(require_roles(UserRole.CUSTOMER))]
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]
StaffOrAdmin = Annotated[User, Depends(require_roles(UserRole.STAFF, UserRole.ADMIN))]
