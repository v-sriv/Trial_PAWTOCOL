"""Admin dashboard endpoints."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.core.dependencies import AdminUser, SessionDep
from app.models.enums import ServiceCategory
from app.schemas.dashboard import DashboardSummary, StaffUtilisationResponse
from app.services.dashboard_service import get_dashboard_summary, get_staff_utilisation

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def read_summary(
    admin: AdminUser,
    session: SessionDep,
    from_at: Annotated[datetime | None, Query(alias="from")] = None,
    to_at: Annotated[datetime | None, Query(alias="to")] = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
) -> DashboardSummary:
    return get_dashboard_summary(session, from_at, to_at, category, location_id)


@router.get("/staff-utilisation", response_model=StaffUtilisationResponse)
def read_staff_utilisation(
    admin: AdminUser,
    session: SessionDep,
    from_at: Annotated[datetime | None, Query(alias="from")] = None,
    to_at: Annotated[datetime | None, Query(alias="to")] = None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
) -> StaffUtilisationResponse:
    return get_staff_utilisation(session, from_at, to_at, category, location_id)
