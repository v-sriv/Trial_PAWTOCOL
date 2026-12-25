"""Bookings table."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    DateTime,
    Index,
    Text,
)
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

from app.models.base import utc_now
from app.models.enums import BookingStatus, BookingType


class Booking(SQLModel, table=True):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("ends_at > starts_at", name="ck_bookings_ends_after_starts"),
        CheckConstraint(
            "base_price_snapshot_paise >= 0", name="ck_bookings_base_price_nonnegative"
        ),
        CheckConstraint(
            "variant_price_snapshot_paise >= 0",
            name="ck_bookings_variant_price_nonnegative",
        ),
        Index("ix_bookings_customer_starts_at", "customer_id", "starts_at"),
        Index("ix_bookings_pet_starts_ends", "pet_id", "starts_at", "ends_at"),
        Index(
            "ix_bookings_staff_starts_ends_status",
            "staff_id",
            "starts_at",
            "ends_at",
            "status",
        ),
        Index(
            "ix_bookings_location_starts_status", "location_id", "starts_at", "status"
        ),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    customer_id: UUID = Field(foreign_key="users.id", nullable=False)
    pet_id: UUID = Field(foreign_key="pets.id", nullable=False)
    service_id: UUID = Field(foreign_key="services.id", index=True, nullable=False)
    variant_id: UUID | None = Field(
        default=None, foreign_key="service_variants.id", index=True
    )
    location_id: UUID = Field(foreign_key="locations.id", nullable=False)
    staff_id: UUID | None = Field(default=None, foreign_key="users.id")
    booking_type: BookingType = Field(
        sa_column=Column(
            SAEnum(BookingType, name="booking_type", native_enum=True), nullable=False
        )
    )
    starts_at: datetime = Field(sa_type=DateTime(timezone=True), nullable=False)
    ends_at: datetime = Field(sa_type=DateTime(timezone=True), nullable=False)
    checked_in_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True)
    )
    checked_out_at: datetime | None = Field(
        default=None, sa_type=DateTime(timezone=True)
    )
    status: BookingStatus = Field(
        sa_column=Column(
            SAEnum(BookingStatus, name="booking_status", native_enum=True),
            nullable=False,
            default=BookingStatus.REQUESTED,
        )
    )
    special_instructions: str | None = Field(default=None, sa_type=Text)
    base_price_snapshot_paise: int = Field(sa_type=BigInteger, nullable=False)
    variant_price_snapshot_paise: int = Field(
        default=0, sa_type=BigInteger, nullable=False
    )
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )
