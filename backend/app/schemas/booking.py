"""Booking, daycare, and staff assignment DTOs."""

from datetime import UTC, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import BookingStatus, BookingType, ServiceCategory
from app.schemas.catalogue import LocationRef


def utc_datetime(value: datetime) -> datetime:
    """Reject naive timestamps and normalize to UTC (API_CONTRACT.md section 1)."""
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("Timestamp must include a timezone offset")
    return value.astimezone(UTC)


class PetRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str


class BookingServiceRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    category: ServiceCategory


class BookingVariantRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str


class StaffRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str


class BookingCreate(BaseModel):
    """Customer ID, price, duration, staff, and status are server-controlled."""

    model_config = ConfigDict(extra="forbid")

    pet_id: UUID
    service_id: UUID
    variant_id: UUID | None = None
    location_id: UUID
    starts_at: datetime
    booking_type: BookingType = BookingType.APPOINTMENT
    special_instructions: str | None = None
    promotion_code: str | None = Field(default=None, max_length=40)

    @field_validator("starts_at")
    @classmethod
    def normalize_starts_at(cls, value: datetime) -> datetime:
        return utc_datetime(value)


class BookingRead(BaseModel):
    """Matches the canonical Booking DTO in API_CONTRACT.md section 3."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    customer_id: UUID
    pet: PetRef
    service: BookingServiceRef
    variant: BookingVariantRef | None = None
    location: LocationRef
    staff: StaffRef | None = None
    booking_type: BookingType
    starts_at: datetime
    ends_at: datetime
    status: BookingStatus
    special_instructions: str | None = None
    base_price_snapshot_paise: int
    variant_price_snapshot_paise: int = 0


class BookingStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: BookingStatus
    note: str | None = None


class BookingReschedule(BaseModel):
    model_config = ConfigDict(extra="forbid")

    starts_at: datetime

    @field_validator("starts_at")
    @classmethod
    def normalize_starts_at(cls, value: datetime) -> datetime:
        return utc_datetime(value)


class AssignStaffRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    staff_id: UUID


class CheckOutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    checked_out_at: datetime | None = None

    @field_validator("checked_out_at")
    @classmethod
    def normalize_checked_out_at(cls, value: datetime | None) -> datetime | None:
        return utc_datetime(value) if value is not None else None
