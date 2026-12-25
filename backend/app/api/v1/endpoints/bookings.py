"""Booking creation, listing, and detail endpoints."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import CurrentUser, SessionDep, StaffOrAdmin
from app.models.enums import BookingStatus, ServiceCategory
from app.schemas.booking import (
    AssignStaffRequest,
    BookingCreate,
    BookingRead,
    BookingReschedule,
    BookingStatusUpdate,
)
from app.schemas.common import Page, PaginationParams
from app.services.booking_service import (
    assign_staff,
    change_booking_status,
    create_booking,
    get_booking_for_user,
    list_bookings,
    reschedule_booking,
    to_booking_read,
)

router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.get("", response_model=Page[BookingRead])
def read_bookings(
    params: Annotated[PaginationParams, Depends()],
    user: CurrentUser,
    session: SessionDep,
    status_filter: Annotated[BookingStatus | None, Query(alias="status")] = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
    staff_id: UUID | None = None,
    from_at: Annotated[datetime | None, Query(alias="from")] = None,
    to_at: Annotated[datetime | None, Query(alias="to")] = None,
) -> Page[BookingRead]:
    return list_bookings(
        session,
        user,
        params,
        status=status_filter,
        category=category,
        location_id=location_id,
        staff_id=staff_id,
        from_at=from_at,
        to_at=to_at,
    )


@router.post("", response_model=BookingRead, status_code=status.HTTP_201_CREATED)
def add_booking(
    payload: BookingCreate, user: CurrentUser, session: SessionDep
) -> BookingRead:
    return create_booking(payload, user, session)


@router.get("/{booking_id}", response_model=BookingRead)
def read_booking(
    booking_id: UUID, user: CurrentUser, session: SessionDep
) -> BookingRead:
    return to_booking_read(session, get_booking_for_user(session, booking_id, user))


@router.patch("/{booking_id}/status", response_model=BookingRead)
def patch_booking_status(
    booking_id: UUID,
    payload: BookingStatusUpdate,
    staff: StaffOrAdmin,
    session: SessionDep,
) -> BookingRead:
    # `payload.note` is accepted for contract parity; MVP schema has no status-event log.
    return change_booking_status(session, booking_id, staff, payload.status)


@router.patch("/{booking_id}/reschedule", response_model=BookingRead)
def patch_booking_reschedule(
    booking_id: UUID,
    payload: BookingReschedule,
    staff: StaffOrAdmin,
    session: SessionDep,
) -> BookingRead:
    return reschedule_booking(session, booking_id, staff, payload.starts_at)


@router.post("/{booking_id}/assign-staff", response_model=BookingRead)
def post_assign_staff(
    booking_id: UUID,
    payload: AssignStaffRequest,
    _staff: StaffOrAdmin,
    session: SessionDep,
) -> BookingRead:
    return assign_staff(session, booking_id, _staff, payload.staff_id)
