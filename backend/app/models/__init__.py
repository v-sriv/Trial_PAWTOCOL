"""SQLModel table models. Imported for metadata registration by Alembic."""

from app.models.catalogue import Location, Service, ServiceLocation, ServiceVariant
from app.models.pet import Pet, Vaccination
from app.models.user import StaffProfile, User

__all__ = [
    "Location",
    "Pet",
    "Service",
    "ServiceLocation",
    "ServiceVariant",
    "StaffProfile",
    "User",
    "Vaccination",
]
