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
