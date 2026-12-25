"""Admin dashboard DTOs."""

from uuid import UUID

from pydantic import BaseModel


class DashboardSummary(BaseModel):
    registered_customers: int
    registered_pets: int
    todays_bookings: int
    active_memberships: int
    revenue_paise: int
    outstanding_paise: int
    vaccinations_due: int


class StaffUtilisationItem(BaseModel):
    staff_id: UUID
    staff_name: str
    assigned_bookings: int
    completed_bookings: int
    booked_minutes: int


class StaffUtilisationResponse(BaseModel):
    items: list[StaffUtilisationItem]
