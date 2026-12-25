"""Location, service, variant, and staff profile DTOs."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.enums import ServiceCategory


class LocationRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str


class ServiceVariantRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    additional_price_paise: int
    duration_delta_minutes: int


class LocationRead(LocationRef):
    address: str
    city: str
    timezone: str
    is_active: bool = True


class LocationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    address: str = Field(min_length=1)
    city: str = Field(min_length=1, max_length=100)
    timezone: str = Field(default="Asia/Kolkata", max_length=64)


class LocationUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    address: str | None = Field(default=None, min_length=1)
    city: str | None = Field(default=None, min_length=1, max_length=100)
    timezone: str | None = Field(default=None, max_length=64)
    is_active: bool | None = None


class ServiceRead(BaseModel):
    """Matches the canonical Service DTO in API_CONTRACT.md section 3."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    category: ServiceCategory
    description: str | None = None
    base_price_paise: int
    duration_minutes: int
    is_active: bool = True
    locations: list[LocationRef] = Field(default_factory=list)
    variants: list[ServiceVariantRef] = Field(default_factory=list)


class ServiceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    category: ServiceCategory
    description: str | None = None
    base_price_paise: int = Field(ge=0)
    duration_minutes: int = Field(gt=0)
    location_ids: list[UUID] = Field(default_factory=list)
    is_active: bool = True


class ServiceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: ServiceCategory | None = None
    description: str | None = None
    base_price_paise: int | None = Field(default=None, ge=0)
    duration_minutes: int | None = Field(default=None, gt=0)
    location_ids: list[UUID] | None = None
    is_active: bool | None = None


class ServiceVariantCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    additional_price_paise: int = Field(default=0, ge=0)
    duration_delta_minutes: int = Field(default=0)
    is_active: bool = True


class ServiceVariantUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=100)
    additional_price_paise: int | None = Field(default=None, ge=0)
    duration_delta_minutes: int | None = None
    is_active: bool | None = None


class StaffProfileRead(BaseModel):
    """Safe staff profile for GET /staff — never includes credentials or hashes."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    full_name: str
    email: EmailStr
    phone: str | None = None
    title: str | None = None
    service_categories: list[str] | None = None
    is_available: bool = True


class StaffCreate(BaseModel):
    """Admin creates a STAFF login; role is set server-side."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=20)
    title: str | None = Field(default=None, max_length=100)
    service_categories: list[ServiceCategory] | None = None
    is_available: bool = True

    @field_validator("email", mode="after")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.lower()
