"""Enumerations shared by table models, API schemas, and services."""

from enum import Enum


class UserRole(str, Enum):
    ADMIN = "ADMIN"
    STAFF = "STAFF"
    CUSTOMER = "CUSTOMER"


class VaccinationStatus(str, Enum):
    COMPLETED = "COMPLETED"
    DUE_SOON = "DUE_SOON"
    OVERDUE = "OVERDUE"


class ServiceCategory(str, Enum):
    GROOMING = "GROOMING"
    DAYCARE = "DAYCARE"
    WELLNESS = "WELLNESS"


class BookingType(str, Enum):
    APPOINTMENT = "APPOINTMENT"
    DAYCARE_HOURLY = "DAYCARE_HOURLY"
    DAYCARE_HALF_DAY = "DAYCARE_HALF_DAY"
    DAYCARE_FULL_DAY = "DAYCARE_FULL_DAY"


class BookingStatus(str, Enum):
    REQUESTED = "REQUESTED"
    CONFIRMED = "CONFIRMED"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"
    REJECTED = "REJECTED"
    NO_SHOW = "NO_SHOW"


class InvoiceStatus(str, Enum):
    DRAFT = "DRAFT"
    CONFIRMED = "CONFIRMED"
    PARTIALLY_PAID = "PARTIALLY_PAID"
    PAID = "PAID"
    OVERDUE = "OVERDUE"
    VOID = "VOID"


class PaymentMethod(str, Enum):
    UPI = "UPI"
    CASH = "CASH"
    CARD = "CARD"
    BANK_TRANSFER = "BANK_TRANSFER"


class PaymentStatus(str, Enum):
    RECORDED = "RECORDED"
    FAILED = "FAILED"
    REFUNDED = "REFUNDED"
