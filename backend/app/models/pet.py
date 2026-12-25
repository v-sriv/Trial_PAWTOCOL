"""Pets and vaccination records tables."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import Column, DateTime, Index, Numeric, Text
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

from app.models.base import utc_now
from app.models.enums import VaccinationStatus


class Pet(SQLModel, table=True):
    __tablename__ = "pets"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    owner_id: UUID = Field(foreign_key="users.id", index=True, nullable=False)
    name: str = Field(max_length=100, nullable=False)
    species: str = Field(max_length=40, nullable=False)
    breed: str | None = Field(default=None, max_length=100)
    date_of_birth: date | None = Field(default=None)
    sex: str | None = Field(default=None, max_length=20)
    weight_kg: Decimal | None = Field(
        default=None, sa_column=Column(Numeric(6, 2), nullable=True)
    )
    allergies: str | None = Field(default=None, sa_type=Text)
    medical_conditions: str | None = Field(default=None, sa_type=Text)
    notes: str | None = Field(default=None, sa_type=Text)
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


class Vaccination(SQLModel, table=True):
    __tablename__ = "vaccinations"
    __table_args__ = (Index("ix_vaccinations_pet_next_due", "pet_id", "next_due_on"),)

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    pet_id: UUID = Field(foreign_key="pets.id", index=True, nullable=False)
    vaccination_name: str = Field(max_length=120, nullable=False)
    administered_on: date | None = Field(default=None)
    next_due_on: date | None = Field(default=None)
    status: VaccinationStatus = Field(
        sa_column=Column(
            SAEnum(VaccinationStatus, name="vaccination_status", native_enum=True),
            nullable=False,
            default=VaccinationStatus.COMPLETED,
        )
    )
    veterinarian_notes: str | None = Field(default=None, sa_type=Text)
    recorded_by: UUID | None = Field(default=None, foreign_key="users.id", index=True)
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )
