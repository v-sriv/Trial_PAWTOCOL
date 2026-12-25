"""Customer pet CRUD endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import CurrentUser, CustomerUser, SessionDep
from app.schemas.common import Page, PaginationParams
from app.schemas.pet import PetCreate, PetRead, PetUpdate
from app.services.pet_service import create_pet, get_pet_for_user, list_pets, update_pet

router = APIRouter(prefix="/pets", tags=["pets"])


@router.get("", response_model=Page[PetRead])
def read_pets(
    params: Annotated[PaginationParams, Depends()],
    user: CurrentUser,
    session: SessionDep,
    owner_id: UUID | None = None,
    is_active: bool | None = None,
) -> Page[PetRead]:
    return list_pets(session, user, params, owner_id=owner_id, is_active=is_active)


@router.post("", response_model=PetRead, status_code=status.HTTP_201_CREATED)
def create_own_pet(
    payload: PetCreate,
    user: CustomerUser,
    session: SessionDep,
) -> PetRead:
    return create_pet(payload, user, session)


@router.get("/{pet_id}", response_model=PetRead)
def read_pet(pet_id: UUID, user: CurrentUser, session: SessionDep) -> PetRead:
    return PetRead.model_validate(get_pet_for_user(session, pet_id, user))


@router.patch("/{pet_id}", response_model=PetRead)
def patch_pet(
    pet_id: UUID, payload: PetUpdate, user: CurrentUser, session: SessionDep
) -> PetRead:
    return update_pet(pet_id, payload, user, session)
