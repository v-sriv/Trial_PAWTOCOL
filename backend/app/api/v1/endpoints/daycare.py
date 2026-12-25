"""Daycare attendance endpoints."""

from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import SessionDep, SettingsDep, StaffOrAdmin
from app.schemas.booking import BookingRead
from app.services.daycare_service import check_in_daycare

router = APIRouter(prefix="/bookings", tags=["daycare"])


@router.post(
    "/{booking_id}/check-in",
    response_model=BookingRead,
    status_code=status.HTTP_200_OK,
)
def post_check_in(
    booking_id: UUID,
    staff: StaffOrAdmin,
    session: SessionDep,
    settings: SettingsDep,
) -> BookingRead:
    return check_in_daycare(session, booking_id, staff, settings)
