"""Admin staff directory and staff account provisioning."""

from uuid import UUID

from sqlalchemy import String, cast, func
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.errors import AppError
from app.core.security import hash_password
from app.models.booking import Booking
from app.models.enums import ServiceCategory, UserRole
from app.models.user import StaffProfile, User
from app.schemas.catalogue import StaffCreate, StaffProfileRead
from app.schemas.common import Page, PaginationParams


def to_staff_profile_read(user: User, profile: StaffProfile) -> StaffProfileRead:
    """Join the two tables into the safe staff DTO; never exposes password_hash."""
    return StaffProfileRead(
        id=profile.id,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        title=profile.title,
        service_categories=profile.service_categories,
        is_available=profile.is_available,
    )


def list_staff(
    session: Session,
    params: PaginationParams,
    location_id: UUID | None = None,
    service_category: ServiceCategory | None = None,
    is_available: bool | None = None,
) -> Page[StaffProfileRead]:
    conditions = [User.role == UserRole.STAFF]
    if is_available is not None:
        conditions.append(StaffProfile.is_available == is_available)
    if service_category is not None:
        # Generic ARRAY lacks .contains(); cast to the PG ARRAY comparator for @>.
        conditions.append(
            cast(StaffProfile.service_categories, postgresql.ARRAY(String)).contains(
                [service_category.value]
            )
        )
    if location_id is not None:
        # staff_profiles has no location column; derive assignment from bookings.
        conditions.append(
            StaffProfile.user_id.in_(
                select(Booking.staff_id).where(Booking.location_id == location_id)
            )
        )

    total = session.exec(
        select(func.count(User.id))
        .join(StaffProfile, StaffProfile.user_id == User.id)
        .where(*conditions)
    ).one()
    rows = session.exec(
        select(User, StaffProfile)
        .join(StaffProfile, StaffProfile.user_id == User.id)
        .where(*conditions)
        .order_by(User.full_name, User.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page(
        [to_staff_profile_read(user, profile) for user, profile in rows], total
    )


def create_staff(payload: StaffCreate, session: Session) -> StaffProfileRead:
    if (
        session.exec(select(User).where(User.email == payload.email)).first()
        is not None
    ):
        raise AppError(
            409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists."
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.STAFF,
        phone=payload.phone,
    )
    session.add(user)
    session.flush()
    profile = StaffProfile(
        user_id=user.id,
        title=payload.title,
        service_categories=(
            [category.value for category in payload.service_categories]
            if payload.service_categories is not None
            else None
        ),
        is_available=payload.is_available,
    )
    session.add(profile)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise AppError(
            409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists."
        ) from None
    session.refresh(user)
    session.refresh(profile)
    return to_staff_profile_read(user, profile)
