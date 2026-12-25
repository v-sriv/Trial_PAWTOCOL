"""Daycare attendance endpoints."""

from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import SessionDep, SettingsDep, StaffOrAdmin
from app.schemas.booking import BookingRead, CheckOutRequest
from app.schemas.daycare import DaycareCheckoutResponse
from app.services.daycare_service import check_in_daycare, check_out_daycare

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


@router.post("/{booking_id}/check-out", response_model=DaycareCheckoutResponse)
def post_check_out(
    booking_id: UUID,
    staff: StaffOrAdmin,
    session: SessionDep,
    settings: SettingsDep,
    payload: CheckOutRequest | None = None,
) -> DaycareCheckoutResponse:
    checked_out_at = payload.checked_out_at if payload is not None else None
    return check_out_daycare(session, booking_id, staff, checked_out_at, settings)
