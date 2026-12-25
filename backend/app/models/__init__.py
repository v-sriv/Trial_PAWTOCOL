"""SQLModel table models. Imported for metadata registration by Alembic."""

from app.models.billing import Invoice, InvoiceItem, Payment
from app.models.booking import Booking
from app.models.catalogue import Location, Service, ServiceLocation, ServiceVariant
from app.models.pet import Pet, Vaccination
from app.models.user import StaffProfile, User

__all__ = [
    "Booking",
    "Invoice",
    "InvoiceItem",
    "Location",
    "Payment",
    "Pet",
    "Service",
    "ServiceLocation",
    "ServiceVariant",
    "StaffProfile",
    "User",
    "Vaccination",
]
