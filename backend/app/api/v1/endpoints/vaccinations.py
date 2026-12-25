"""Vaccination record endpoints and due-date listing."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import CurrentUser, SessionDep, StaffOrAdmin
from app.schemas.common import Page, PaginationParams
from app.schemas.pet import VaccinationCreate, VaccinationRead
from app.services.vaccination_service import (
    create_vaccination,
    list_due_vaccinations,
    list_pet_vaccinations,
)

router = APIRouter(tags=["vaccinations"])


@router.get("/pets/{pet_id}/vaccinations", response_model=Page[VaccinationRead])
def read_pet_vaccinations(
    pet_id: UUID,
    params: Annotated[PaginationParams, Depends()],
    user: CurrentUser,
    session: SessionDep,
) -> Page[VaccinationRead]:
    return list_pet_vaccinations(session, pet_id, user, params)


@router.post(
    "/pets/{pet_id}/vaccinations",
    response_model=VaccinationRead,
    status_code=status.HTTP_201_CREATED,
)
def add_pet_vaccination(
    pet_id: UUID,
    payload: VaccinationCreate,
    staff: StaffOrAdmin,
    session: SessionDep,
) -> VaccinationRead:
    return create_vaccination(session, pet_id, payload, staff)


@router.get("/vaccinations/due", response_model=Page[VaccinationRead])
def read_due_vaccinations(
    params: Annotated[PaginationParams, Depends()],
    user: StaffOrAdmin,
    session: SessionDep,
    from_date: Annotated[date | None, Query(alias="from")] = None,
    to_date: Annotated[date | None, Query(alias="to")] = None,
) -> Page[VaccinationRead]:
    return list_due_vaccinations(session, user, params, from_date, to_date)
