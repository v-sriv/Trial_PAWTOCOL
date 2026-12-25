"""Pet and vaccination DTOs."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import VaccinationStatus


class PetCreate(BaseModel):
    """Owner is derived from the JWT; never accepted in the request body."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    species: str = Field(min_length=1, max_length=40)
    breed: str | None = Field(default=None, max_length=100)
    date_of_birth: date | None = None
    sex: str | None = Field(default=None, max_length=20)
    weight_kg: float | None = Field(default=None, ge=0, le=9999.99)
    allergies: str | None = None
    medical_conditions: str | None = None
    notes: str | None = None

    @field_validator("species", mode="after")
    @classmethod
    def normalize_species(cls, value: str) -> str:
        return value.strip().upper()


class PetUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=100)
    species: str | None = Field(default=None, min_length=1, max_length=40)
    breed: str | None = Field(default=None, max_length=100)
    date_of_birth: date | None = None
    sex: str | None = Field(default=None, max_length=20)
    weight_kg: float | None = Field(default=None, ge=0, le=9999.99)
    allergies: str | None = None
    medical_conditions: str | None = None
    notes: str | None = None
    is_active: bool | None = None

    @field_validator("species", mode="after")
    @classmethod
    def normalize_species(cls, value: str | None) -> str | None:
        return value.strip().upper() if value is not None else None


class PetRead(BaseModel):
    """Matches the canonical Pet DTO in API_CONTRACT.md section 3."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    owner_id: UUID
    name: str
    species: str
    breed: str | None = None
    date_of_birth: date | None = None
    weight_kg: float | None = None
    allergies: str | None = None
    medical_conditions: str | None = None
    notes: str | None = None


class VaccinationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vaccination_name: str = Field(min_length=1, max_length=120)
    administered_on: date | None = None
    next_due_on: date | None = None
    veterinarian_notes: str | None = None

    @model_validator(mode="after")
    def check_due_after_administered(self) -> "VaccinationCreate":
        if (
            self.administered_on is not None
            and self.next_due_on is not None
            and self.next_due_on < self.administered_on
        ):
            raise ValueError("next_due_on cannot be earlier than administered_on")
        return self


class VaccinationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    pet_id: UUID
    vaccination_name: str
    administered_on: date | None = None
    next_due_on: date | None = None
    status: VaccinationStatus
    veterinarian_notes: str | None = None
    recorded_by: UUID | None = None
