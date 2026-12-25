"""Users and staff profiles tables."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import ARRAY, Column, DateTime, String, Text
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

from app.models.base import utc_now
from app.models.enums import UserRole


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    full_name: str = Field(max_length=120, nullable=False)
    email: str = Field(max_length=255, nullable=False, unique=True, index=True)
    password_hash: str = Field(sa_type=Text, nullable=False)
    role: UserRole = Field(
        sa_column=Column(
            SAEnum(UserRole, name="user_role", native_enum=True), nullable=False
        )
    )
    phone: str | None = Field(default=None, max_length=20)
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


class StaffProfile(SQLModel, table=True):
    __tablename__ = "staff_profiles"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    user_id: UUID = Field(
        foreign_key="users.id", unique=True, index=True, nullable=False
    )
    title: str | None = Field(default=None, max_length=100)
    service_categories: list[str] | None = Field(
        default=None, sa_column=Column(ARRAY(String), nullable=True)
    )
    is_available: bool = Field(default=True, nullable=False)
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )
