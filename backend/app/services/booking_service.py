"""Booking creation rules, availability checks, and read DTO assembly."""

from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.booking import Booking
from app.models.catalogue import Location, Service, ServiceLocation, ServiceVariant
from app.models.enums import BookingStatus, ServiceCategory, UserRole
from app.models.pet import Pet
from app.models.user import StaffProfile, User
from app.schemas.booking import (
    BookingCreate,
    BookingRead,
    BookingServiceRef,
    BookingVariantRef,
    PetRef,
    StaffRef,
    utc_datetime,
)
from app.schemas.catalogue import LocationRef
from app.schemas.common import Page, PaginationParams
from app.services.invoice_service import ensure_invoice_for_booking

# REQUESTED also reserves a slot; terminal states never block availability.
ACTIVE_BOOKING_STATUSES = (
    BookingStatus.REQUESTED,
    BookingStatus.CONFIRMED,
    BookingStatus.IN_PROGRESS,
)


def to_booking_read(session: Session, booking: Booking) -> BookingRead:
    """Assemble the canonical nested Booking DTO from related table rows."""
    pet = session.get(Pet, booking.pet_id)
    service = session.get(Service, booking.service_id)
    variant = (
        session.get(ServiceVariant, booking.variant_id) if booking.variant_id else None
    )
    location = session.get(Location, booking.location_id)
    staff = session.get(User, booking.staff_id) if booking.staff_id else None
    return BookingRead(
        id=booking.id,
        customer_id=booking.customer_id,
        pet=PetRef.model_validate(pet),
        service=BookingServiceRef.model_validate(service),
        variant=BookingVariantRef.model_validate(variant) if variant else None,
        location=LocationRef.model_validate(location),
        staff=StaffRef.model_validate(staff) if staff else None,
        booking_type=booking.booking_type,
        starts_at=booking.starts_at,
        ends_at=booking.ends_at,
        status=booking.status,
        special_instructions=booking.special_instructions,
        base_price_snapshot_paise=booking.base_price_snapshot_paise,
        variant_price_snapshot_paise=booking.variant_price_snapshot_paise,
    )


def _overlap_conditions(starts_at: datetime, ends_at: datetime) -> list:
    """Half-open interval overlap: [starts_at, ends_at)."""
    return [
        Booking.status.in_(ACTIVE_BOOKING_STATUSES),
        Booking.starts_at < ends_at,
        Booking.ends_at > starts_at,
    ]


def _assert_no_conflict(
    session: Session,
    starts_at: datetime,
    ends_at: datetime,
    *,
    pet_id: UUID | None = None,
    staff_id: UUID | None = None,
    exclude_booking_id: UUID | None = None,
) -> None:
    """Check either pet-level or staff-level overlap (or both) on half-open intervals."""
    conditions = _overlap_conditions(starts_at, ends_at)
    if pet_id is not None:
        conditions.append(Booking.pet_id == pet_id)
    if staff_id is not None:
        conditions.append(Booking.staff_id == staff_id)
    if exclude_booking_id is not None:
        conditions.append(Booking.id != exclude_booking_id)
    conflict = session.exec(select(Booking.id).where(*conditions).limit(1)).first()
    if conflict is not None:
        raise AppError(
            409,
            "BOOKING_CONFLICT",
            "An active booking already overlaps the requested time slot.",
        )


def create_booking(payload: BookingCreate, user: User, session: Session) -> BookingRead:
    """Validate inputs, snapshot prices, and persist a REQUESTED booking."""
    if user.role not in (UserRole.CUSTOMER, UserRole.ADMIN):
        raise AppError(
            403, "FORBIDDEN", "Only customers or admins can create bookings."
        )

    pet = session.get(Pet, payload.pet_id)
    if pet is None or (user.role == UserRole.CUSTOMER and pet.owner_id != user.id):
        raise AppError(404, "PET_NOT_FOUND", "Pet not found.")

    service = session.get(Service, payload.service_id)
    location = session.get(Location, payload.location_id)
    if (
        service is None
        or not service.is_active
        or location is None
        or not location.is_active
        or session.get(ServiceLocation, (service.id, location.id)) is None
    ):
        raise AppError(
            422,
            "SERVICE_UNAVAILABLE",
            "This service is not available at the selected location.",
        )

    variant = None
    if payload.variant_id is not None:
        variant = session.get(ServiceVariant, payload.variant_id)
        if variant is None or variant.service_id != service.id or not variant.is_active:
            raise AppError(
                422,
                "INVALID_VARIANT",
                "The selected variant is not valid for this service.",
            )

    duration_minutes = service.duration_minutes + (
        variant.duration_delta_minutes if variant is not None else 0
    )
    if duration_minutes <= 0:
        raise AppError(
            422, "INVALID_VARIANT", "The resulting booking duration must be positive."
        )
    ends_at = payload.starts_at + timedelta(minutes=duration_minutes)

    _assert_no_conflict(session, payload.starts_at, ends_at, pet_id=pet.id)

    booking = Booking(
        customer_id=pet.owner_id,
        pet_id=pet.id,
        service_id=service.id,
        variant_id=variant.id if variant else None,
        location_id=location.id,
        staff_id=None,
        booking_type=payload.booking_type,
        starts_at=payload.starts_at,
        ends_at=ends_at,
        status=BookingStatus.REQUESTED,
        special_instructions=payload.special_instructions,
        base_price_snapshot_paise=service.base_price_paise,
        variant_price_snapshot_paise=variant.additional_price_paise if variant else 0,
    )
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return to_booking_read(session, booking)


def _list_conditions(
    user: User,
    status: BookingStatus | None,
    category: ServiceCategory | None,
    location_id: UUID | None,
    staff_id: UUID | None,
    from_at: datetime | None,
    to_at: datetime | None,
) -> list:
    if user.role == UserRole.CUSTOMER:
        conditions = [Booking.customer_id == user.id]
        if staff_id is not None:
            raise AppError(403, "FORBIDDEN", "You cannot filter by staff_id.")
    elif user.role == UserRole.STAFF:
        conditions = [Booking.staff_id == user.id]
        if staff_id is not None:
            raise AppError(403, "FORBIDDEN", "You cannot filter by staff_id.")
    else:
        conditions = []
        if staff_id is not None:
            conditions.append(Booking.staff_id == staff_id)

    if status is not None:
        conditions.append(Booking.status == status)
    if location_id is not None:
        conditions.append(Booking.location_id == location_id)
    if category is not None:
        conditions.append(
            Booking.service_id.in_(
                select(Service.id).where(Service.category == category)
            )
        )
    if from_at is not None:
        conditions.append(Booking.starts_at >= from_at)
    if to_at is not None:
        conditions.append(Booking.starts_at <= to_at)
    return conditions


def list_bookings(
    session: Session,
    user: User,
    params: PaginationParams,
    status: BookingStatus | None = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
    staff_id: UUID | None = None,
    from_at: datetime | None = None,
    to_at: datetime | None = None,
) -> Page[BookingRead]:
    try:
        from_at = utc_datetime(from_at) if from_at is not None else None
        to_at = utc_datetime(to_at) if to_at is not None else None
    except ValueError:
        raise AppError(
            422, "VALIDATION_ERROR", "from and to must include a timezone offset."
        ) from None
    if from_at is not None and to_at is not None and from_at > to_at:
        raise AppError(400, "BAD_REQUEST", "from cannot be later than to.")

    conditions = _list_conditions(
        user, status, category, location_id, staff_id, from_at, to_at
    )
    total = session.exec(select(func.count(Booking.id)).where(*conditions)).one()
    bookings = session.exec(
        select(Booking)
        .where(*conditions)
        .order_by(Booking.starts_at.desc(), Booking.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page(
        [to_booking_read(session, booking) for booking in bookings], total
    )


def get_booking_for_user(session: Session, booking_id: UUID, user: User) -> Booking:
    booking = session.get(Booking, booking_id)
    if booking is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Booking not found.")
    if user.role == UserRole.ADMIN:
        return booking
    if user.role == UserRole.CUSTOMER and booking.customer_id == user.id:
        return booking
    if user.role == UserRole.STAFF and booking.staff_id == user.id:
        return booking
    raise AppError(404, "RESOURCE_NOT_FOUND", "Booking not found.")


def get_booking_for_staff_or_admin(
    session: Session, booking_id: UUID, user: User
) -> Booking:
    if user.role not in (UserRole.STAFF, UserRole.ADMIN):
        raise AppError(
            403, "FORBIDDEN", "You do not have permission to manage bookings."
        )
    booking = session.get(Booking, booking_id)
    if booking is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Booking not found.")
    if user.role == UserRole.STAFF and booking.staff_id != user.id:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Booking not found.")
    return booking


# Allowed status transitions (API_CONTRACT.md section 7).
ALLOWED_TRANSITIONS: dict[BookingStatus, set[BookingStatus]] = {
    BookingStatus.REQUESTED: {
        BookingStatus.CONFIRMED,
        BookingStatus.REJECTED,
        BookingStatus.CANCELLED,
    },
    BookingStatus.CONFIRMED: {
        BookingStatus.IN_PROGRESS,
        BookingStatus.CANCELLED,
        BookingStatus.NO_SHOW,
    },
    BookingStatus.IN_PROGRESS: {BookingStatus.COMPLETED},
}


def change_booking_status(
    session: Session, booking_id: UUID, user: User, new_status: BookingStatus
) -> BookingRead:
    """Enforce the transition graph; terminal states cannot be reopened."""
    booking = get_booking_for_staff_or_admin(session, booking_id, user)
    if new_status not in ALLOWED_TRANSITIONS.get(booking.status, set()):
        raise AppError(
            409,
            "INVALID_STATUS_TRANSITION",
            f"Cannot change status from {booking.status.value} to {new_status.value}.",
        )
    booking.status = new_status
    session.add(booking)
    if new_status == BookingStatus.COMPLETED:
        # Idempotent: one invoice per completed booking (API_CONTRACT.md section 10).
        ensure_invoice_for_booking(session, booking)
    session.commit()
    session.refresh(booking)
    return to_booking_read(session, booking)


def _recalculate_ends_at(
    session: Session, booking: Booking, starts_at: datetime
) -> datetime:
    service = session.get(Service, booking.service_id)
    variant = (
        session.get(ServiceVariant, booking.variant_id)
        if booking.variant_id is not None
        else None
    )
    duration = service.duration_minutes + (
        variant.duration_delta_minutes if variant else 0
    )
    if duration <= 0:
        raise AppError(
            422, "BAD_REQUEST", "The resulting booking duration must be positive."
        )
    return starts_at + timedelta(minutes=duration)


def reschedule_booking(
    session: Session, booking_id: UUID, user: User, starts_at: datetime
) -> BookingRead:
    """Recalculate end time and recheck conflicts atomically."""
    booking = get_booking_for_staff_or_admin(session, booking_id, user)
    if booking.status not in (BookingStatus.REQUESTED, BookingStatus.CONFIRMED):
        raise AppError(
            409,
            "INVALID_STATUS_TRANSITION",
            "Only requested or confirmed bookings can be rescheduled.",
        )
    ends_at = _recalculate_ends_at(session, booking, starts_at)
    _assert_no_conflict(
        session,
        starts_at,
        ends_at,
        pet_id=booking.pet_id,
        exclude_booking_id=booking.id,
    )
    if booking.staff_id is not None:
        _assert_no_conflict(
            session,
            starts_at,
            ends_at,
            staff_id=booking.staff_id,
            exclude_booking_id=booking.id,
        )
    booking.starts_at = starts_at
    booking.ends_at = ends_at
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return to_booking_read(session, booking)


def assign_staff(
    session: Session, booking_id: UUID, user: User, staff_id: UUID
) -> BookingRead:
    """Verify staff role, availability, capability tags, and schedule conflicts."""
    booking = get_booking_for_staff_or_admin(session, booking_id, user)
    if booking.status in (
        BookingStatus.COMPLETED,
        BookingStatus.CANCELLED,
        BookingStatus.REJECTED,
        BookingStatus.NO_SHOW,
    ):
        raise AppError(
            409,
            "INVALID_STATUS_TRANSITION",
            "Cannot assign staff to a terminal booking.",
        )

    staff_user = session.get(User, staff_id)
    profile = (
        session.exec(
            select(StaffProfile).where(StaffProfile.user_id == staff_id)
        ).first()
        if staff_user is not None
        else None
    )
    if (
        staff_user is None
        or staff_user.role != UserRole.STAFF
        or not staff_user.is_active
        or profile is None
    ):
        raise AppError(
            422, "BAD_REQUEST", "The selected user is not an active staff member."
        )
    if not profile.is_available:
        raise AppError(
            422, "BAD_REQUEST", "The selected staff member is not available."
        )

    service = session.get(Service, booking.service_id)
    if (
        profile.service_categories is not None
        and service.category.value not in profile.service_categories
    ):
        raise AppError(
            422,
            "BAD_REQUEST",
            "The selected staff member does not have the required service capability.",
        )

    _assert_no_conflict(
        session,
        booking.starts_at,
        booking.ends_at,
        pet_id=booking.pet_id,
        exclude_booking_id=booking.id,
    )
    _assert_no_conflict(
        session,
        booking.starts_at,
        booking.ends_at,
        staff_id=staff_id,
        exclude_booking_id=booking.id,
    )
    booking.staff_id = staff_id
    session.add(booking)
    session.commit()
    session.refresh(booking)
    return to_booking_read(session, booking)
