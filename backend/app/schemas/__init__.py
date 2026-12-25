"""Explicit API request/response DTOs. Table models are never returned directly."""

from app.schemas.catalogue import (
    LocationCreate,
    LocationRead,
    LocationRef,
    LocationUpdate,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    ServiceVariantCreate,
    ServiceVariantRef,
    ServiceVariantUpdate,
    StaffCreate,
    StaffProfileRead,
)
from app.schemas.common import (
    ErrorBody,
    ErrorDetail,
    ErrorResponse,
    Page,
    PaginationParams,
)
from app.schemas.pet import (
    PetCreate,
    PetRead,
    PetUpdate,
    VaccinationCreate,
    VaccinationRead,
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
    "LocationCreate",
    "LocationRead",
    "LocationRef",
    "LocationUpdate",
    "LoginRequest",
    "Page",
    "PaginationParams",
    "PetCreate",
    "PetRead",
    "PetUpdate",
    "ProfileUpdate",
    "ServiceCreate",
    "ServiceRead",
    "ServiceUpdate",
    "ServiceVariantCreate",
    "ServiceVariantRef",
    "ServiceVariantUpdate",
    "StaffCreate",
    "StaffProfileRead",
    "TokenResponse",
    "UserCreate",
    "UserRead",
    "VaccinationCreate",
    "VaccinationRead",
]
