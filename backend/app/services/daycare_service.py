"""Daycare attendance rules: vaccination gate and check-in/out lifecycle."""

from datetime import UTC, date, datetime
from uuid import UUID

from sqlmodel import Session, select

from app.core.config import Settings
from app.core.errors import AppError
from app.models.enums import BookingStatus, BookingType
from app.models.pet import Vaccination
from app.models.user import User
from app.schemas.booking import BookingRead
from app.schemas.common import ErrorDetail
from app.services.booking_service import (
    get_booking_for_staff_or_admin,
    to_booking_read,
)

DAYCARE_BOOKING_TYPES = (
    BookingType.DAYCARE_HOURLY,
    BookingType.DAYCARE_HALF_DAY,
    BookingType.DAYCARE_FULL_DAY,
)


def _assert_vaccinations_valid(
    session: Session, pet_id: UUID, check_in_date: date, required_names: list[str]
) -> None:
    """Require a completed dose per name whose next due date is null or >= check-in date."""
    records = session.exec(
        select(Vaccination).where(Vaccination.pet_id == pet_id)
    ).all()
    missing = [
        ErrorDetail(field=f"vaccinations.{name}", issue="missing_or_expired")
        for name in required_names
        if not any(
            record.vaccination_name.strip().upper() == name
            and record.administered_on is not None
            and (record.next_due_on is None or record.next_due_on >= check_in_date)
            for record in records
        )
    ]
    if missing:
        raise AppError(
            422,
            "VACCINATION_REQUIREMENT_NOT_MET",
            "Daycare check-in is blocked by missing or overdue vaccinations.",
            missing,
        )


def check_in_daycare(
    session: Session, booking_id: UUID, user: User, settings: Settings
) -> BookingRead:
    booking = get_booking_for_staff_or_admin(session, booking_id, user)
    if booking.booking_type not in DAYCARE_BOOKING_TYPES:
        raise AppError(
            422, "BAD_REQUEST", "Check-in is only available for daycare bookings."
        )
    if booking.status != BookingStatus.CONFIRMED:
        raise AppError(
            409,
            "INVALID_STATUS_TRANSITION",
            "Only confirmed daycare bookings can be checked in.",
        )

    now = datetime.now(UTC)
    _assert_vaccinations_valid(
        session, booking.pet_id, now.date(), settings.REQUIRED_DAYCARE_VACCINATIONS
    )
    booking.checked_in_at = now
    booking.status = BookingStatus.IN_PROGRESS
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return to_booking_read(session, booking)
