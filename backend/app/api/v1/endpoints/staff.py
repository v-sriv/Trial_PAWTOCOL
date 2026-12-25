"""Admin staff directory and staff account creation endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import AdminUser, SessionDep
from app.models.enums import ServiceCategory
from app.schemas.catalogue import StaffCreate, StaffProfileRead
from app.schemas.common import Page, PaginationParams
from app.services.staff_service import create_staff, list_staff

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("", response_model=Page[StaffProfileRead])
def read_staff(
    params: Annotated[PaginationParams, Depends()],
    _admin: AdminUser,
    session: SessionDep,
    location_id: UUID | None = None,
    service_category: ServiceCategory | None = None,
    is_available: bool | None = None,
) -> Page[StaffProfileRead]:
    return list_staff(
        session,
        params,
        location_id=location_id,
        service_category=service_category,
        is_available=is_available,
    )


@router.post("", response_model=StaffProfileRead, status_code=status.HTTP_201_CREATED)
def add_staff(
    payload: StaffCreate, _admin: AdminUser, session: SessionDep
) -> StaffProfileRead:
    return create_staff(payload, session)
