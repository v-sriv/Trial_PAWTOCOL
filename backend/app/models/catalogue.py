"""Locations, services, service-location links, and service variants tables."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    DateTime,
    Index,
    Text,
    UniqueConstraint,
)
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

from app.models.base import utc_now
from app.models.enums import ServiceCategory


class Location(SQLModel, table=True):
    __tablename__ = "locations"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    name: str = Field(max_length=120, nullable=False)
    address: str = Field(sa_type=Text, nullable=False)
    city: str = Field(max_length=100, nullable=False)
    timezone: str = Field(default="Asia/Kolkata", max_length=64, nullable=False)
    is_active: bool = Field(default=True, nullable=False)
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )


class Service(SQLModel, table=True):
    __tablename__ = "services"
    __table_args__ = (
        CheckConstraint(
            "base_price_paise >= 0", name="ck_services_base_price_nonnegative"
        ),
        CheckConstraint("duration_minutes > 0", name="ck_services_duration_positive"),
        Index("ix_services_category_is_active", "category", "is_active"),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    name: str = Field(max_length=120, nullable=False)
    category: ServiceCategory = Field(
        sa_column=Column(
            SAEnum(ServiceCategory, name="service_category", native_enum=True),
            nullable=False,
        )
    )
    description: str | None = Field(default=None, sa_type=Text)
    base_price_paise: int = Field(sa_type=BigInteger, nullable=False)
    duration_minutes: int = Field(nullable=False)
    is_active: bool = Field(default=True, nullable=False)
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )


class ServiceLocation(SQLModel, table=True):
    __tablename__ = "service_locations"
    __table_args__ = (Index("ix_service_locations_location_id", "location_id"),)

    service_id: UUID = Field(foreign_key="services.id", primary_key=True)
    location_id: UUID = Field(foreign_key="locations.id", primary_key=True)


class ServiceVariant(SQLModel, table=True):
    __tablename__ = "service_variants"
    __table_args__ = (
        CheckConstraint(
            "additional_price_paise >= 0", name="ck_service_variants_price_nonnegative"
        ),
        UniqueConstraint("service_id", "name", name="uq_service_variants_service_name"),
        Index("ix_service_variants_service_is_active", "service_id", "is_active"),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    service_id: UUID = Field(foreign_key="services.id", index=True, nullable=False)
    name: str = Field(max_length=100, nullable=False)
    additional_price_paise: int = Field(default=0, sa_type=BigInteger, nullable=False)
    duration_delta_minutes: int = Field(default=0, nullable=False)
    is_active: bool = Field(default=True, nullable=False)
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )
