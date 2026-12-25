"""Admin dashboard aggregates with explicit metric definitions."""

from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.billing import Invoice, Payment
from app.models.booking import Booking
from app.models.catalogue import Service
from app.models.enums import (
    BookingStatus,
    InvoiceStatus,
    PaymentStatus,
    ServiceCategory,
    UserRole,
)
from app.models.pet import Pet, Vaccination
from app.models.user import User
from app.schemas.booking import utc_datetime
from app.schemas.dashboard import (
    DashboardSummary,
    StaffUtilisationItem,
    StaffUtilisationResponse,
)
from app.services.vaccination_service import DUE_SOON_DAYS

# Cancelled/rejected/no-show bookings do not consume staff time.
TIME_CONSUMING_STATUSES = (
    BookingStatus.REQUESTED,
    BookingStatus.CONFIRMED,
    BookingStatus.IN_PROGRESS,
    BookingStatus.COMPLETED,
)


def _normalize_window(
    from_at: datetime | None, to_at: datetime | None
) -> tuple[datetime | None, datetime | None]:
    try:
        from_at = utc_datetime(from_at) if from_at is not None else None
        to_at = utc_datetime(to_at) if to_at is not None else None
    except ValueError:
        raise AppError(
            422, "VALIDATION_ERROR", "from and to must include a timezone offset."
        ) from None
    if from_at is not None and to_at is not None and from_at > to_at:
        raise AppError(400, "BAD_REQUEST", "from cannot be later than to.")
    return from_at, to_at


def _booking_scope_conditions(
    category: ServiceCategory | None, location_id: UUID | None
) -> list:
    conditions = []
    if category is not None:
        conditions.append(
            Booking.service_id.in_(
                select(Service.id).where(Service.category == category)
            )
        )
    if location_id is not None:
        conditions.append(Booking.location_id == location_id)
    return conditions


def _today_utc_bounds() -> tuple[datetime, datetime]:
    today_start = datetime.now(UTC).replace(hour=0, minute=0, second=0, microsecond=0)
    return today_start, today_start + timedelta(days=1)


def get_dashboard_summary(
    session: Session,
    from_at: datetime | None = None,
    to_at: datetime | None = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
) -> DashboardSummary:
    from_at, to_at = _normalize_window(from_at, to_at)
    scope = _booking_scope_conditions(category, location_id)
    today_start, tomorrow_start = _today_utc_bounds()
    today = date.today()

    # Snapshot counts are not period-scoped.
    registered_customers = session.exec(
        select(func.count(User.id)).where(
            User.role == UserRole.CUSTOMER, User.is_active.is_(True)
        )
    ).one()
    registered_pets = session.exec(select(func.count(Pet.id))).one()
    vaccinations_due = session.exec(
        select(func.count(Vaccination.id)).where(
            Vaccination.next_due_on.is_not(None),
            Vaccination.next_due_on <= today + timedelta(days=DUE_SOON_DAYS),
        )
    ).one()

    today_conditions = [
        Booking.starts_at >= today_start,
        Booking.starts_at < tomorrow_start,
        *scope,
    ]
    todays_bookings = session.exec(
        select(func.count(Booking.id)).where(*today_conditions)
    ).one()

    # Period-scoped metrics; category/location scope always applies via the booking.
    payment_conditions = [
        Payment.status == PaymentStatus.RECORDED,
        *scope,
    ]
    if from_at is not None:
        payment_conditions.append(Payment.received_at >= from_at)
    if to_at is not None:
        payment_conditions.append(Payment.received_at <= to_at)
    revenue_paise = session.exec(
        select(func.coalesce(func.sum(Payment.amount_paise), 0))
        .select_from(Payment)
        .join(Invoice, Payment.invoice_id == Invoice.id)
        .join(Booking, Invoice.booking_id == Booking.id)
        .where(*payment_conditions)
    ).one()

    invoice_conditions = [
        Invoice.status != InvoiceStatus.VOID,
        Invoice.total_paise - Invoice.amount_paid_paise > 0,
        *scope,
    ]
    if from_at is not None:
        invoice_conditions.append(Invoice.created_at >= from_at)
    if to_at is not None:
        invoice_conditions.append(Invoice.created_at <= to_at)
    outstanding_paise = session.exec(
        select(
            func.coalesce(func.sum(Invoice.total_paise - Invoice.amount_paid_paise), 0)
        )
        .select_from(Invoice)
        .join(Booking, Invoice.booking_id == Booking.id)
        .where(*invoice_conditions)
    ).one()

    return DashboardSummary(
        registered_customers=registered_customers,
        registered_pets=registered_pets,
        todays_bookings=todays_bookings,
        # Membership tables are stretch features (DATABASE_SCHEMA.md section 6).
        active_memberships=0,
        revenue_paise=revenue_paise,
        outstanding_paise=outstanding_paise,
        vaccinations_due=vaccinations_due,
    )


def get_staff_utilisation(
    session: Session,
    from_at: datetime | None = None,
    to_at: datetime | None = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
) -> StaffUtilisationResponse:
    from_at, to_at = _normalize_window(from_at, to_at)
    conditions = [
        Booking.staff_id == User.id,
        *_booking_scope_conditions(category, location_id),
    ]
    if from_at is not None:
        conditions.append(Booking.starts_at >= from_at)
    if to_at is not None:
        conditions.append(Booking.starts_at <= to_at)

    rows = session.exec(
        select(
            User.id,
            User.full_name,
            Booking.status,
            Booking.starts_at,
            Booking.ends_at,
        )
        .select_from(User)
        .join(Booking, Booking.staff_id == User.id, isouter=True)
        .where(User.role == UserRole.STAFF, User.is_active.is_(True), *conditions)
    ).all()

    stats: dict[UUID, dict] = {
        staff_id: {
            "staff_name": full_name,
            "assigned_bookings": 0,
            "completed_bookings": 0,
            "booked_minutes": 0,
        }
        for staff_id, full_name in session.exec(
            select(User.id, User.full_name).where(
                User.role == UserRole.STAFF, User.is_active.is_(True)
            )
        ).all()
    }
    for staff_id, _full_name, status, starts_at, ends_at in rows:
        if status is None:
            continue
        entry = stats[staff_id]
        entry["assigned_bookings"] += 1
        if status == BookingStatus.COMPLETED:
            entry["completed_bookings"] += 1
        if status in TIME_CONSUMING_STATUSES:
            minutes = (ends_at - starts_at).total_seconds() / 60
            entry["booked_minutes"] += round(minutes)

    return StaffUtilisationResponse(
        items=[
            StaffUtilisationItem(
                staff_id=staff_id,
                staff_name=entry["staff_name"],
                assigned_bookings=entry["assigned_bookings"],
                completed_bookings=entry["completed_bookings"],
                booked_minutes=entry["booked_minutes"],
            )
            for staff_id, entry in stats.items()
        ]
    )
