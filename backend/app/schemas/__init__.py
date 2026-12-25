"""Explicit API request/response DTOs. Table models are never returned directly."""

from app.schemas.common import (
    ErrorBody,
    ErrorDetail,
    ErrorResponse,
    Page,
    PaginationParams,
)
from app.schemas.user import (
    LoginRequest,
    ProfileUpdate,
    TokenResponse,
    UserCreate,
    UserRead,
)

__all__ = [
    "ErrorBody",
    "ErrorDetail",
    "ErrorResponse",
    "LoginRequest",
    "Page",
    "PaginationParams",
    "ProfileUpdate",
    "TokenResponse",
    "UserCreate",
    "UserRead",
]
