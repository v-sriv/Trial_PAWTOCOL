"""SQLModel table models. Imported for metadata registration by Alembic."""

from app.models.pet import Pet, Vaccination
from app.models.user import StaffProfile, User

__all__ = ["Pet", "StaffProfile", "User", "Vaccination"]
