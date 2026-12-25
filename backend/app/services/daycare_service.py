"""Daycare attendance rules: vaccination gate and check-in/out lifecycle."""

from datetime import UTC, date, datetime
from math import ceil
from uuid import UUID

from sqlmodel import Session, select

from app.core.config import Settings
from app.core.errors import AppError
from app.models.enums import BookingStatus, BookingType
from app.models.pet import Vaccination
from app.models.user import User
from app.schemas.booking import BookingRead, utc_datetime
from app.schemas.common import ErrorDetail
from app.schemas.daycare import DaycareCheckoutResponse
from app.services.booking_service import (
    get_booking_for_staff_or_admin,
    to_booking_read,
)
from app.services.invoice_service import ensure_invoice_for_booking, to_invoice_read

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


def _as_utc(value: datetime) -> datetime:
    """Postgres TIMESTAMPTZ is always aware; guard against naive values from SQLite tests."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def calculate_extra_charge_paise(
    ends_at: datetime,
    checked_out_at: datetime,
    grace_minutes: int,
    rate_per_hour_paise: int,
) -> int:
    """Free `grace_minutes`, then charge `rate_per_hour_paise` per started hour."""
    late_minutes = (
        _as_utc(checked_out_at) - _as_utc(ends_at)
    ).total_seconds() / 60 - grace_minutes
    if late_minutes <= 0:
        return 0
    return ceil(late_minutes / 60) * rate_per_hour_paise


def check_out_daycare(
    session: Session,
    booking_id: UUID,
    user: User,
    checked_out_at: datetime | None,
    settings: Settings,
) -> DaycareCheckoutResponse:
    """Atomically record check-out, extra charge, completion, and invoice creation."""
    booking = get_booking_for_staff_or_admin(session, booking_id, user)
    if booking.checked_in_at is None or booking.status != BookingStatus.IN_PROGRESS:
        raise AppError(
            409,
            "INVALID_STATUS_TRANSITION",
            "Booking must be checked in before check-out.",
        )

    check_out_time = (
        utc_datetime(checked_out_at)
        if checked_out_at is not None
        else datetime.now(UTC)
    )
    if check_out_time < _as_utc(booking.checked_in_at):
        raise AppError(
            422, "BAD_REQUEST", "checked_out_at cannot be earlier than check-in time."
        )

    extra_charge_paise = calculate_extra_charge_paise(
        booking.ends_at,
        check_out_time,
        settings.DAYCARE_GRACE_MINUTES,
        settings.DAYCARE_EXTRA_CHARGE_PER_HOUR_PAISE,
    )
    booking.checked_out_at = check_out_time
    booking.status = BookingStatus.COMPLETED
    session.add(booking)
    invoice = ensure_invoice_for_booking(session, booking, extra_charge_paise)
    session.commit()
    session.refresh(booking)
    session.refresh(invoice)
    return DaycareCheckoutResponse(
        booking=to_booking_read(session, booking),
        invoice=to_invoice_read(invoice),
        extra_charge_paise=extra_charge_paise,
    )
