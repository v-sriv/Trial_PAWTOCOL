"""Pet business rules: ownership isolation, pagination, and updates."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.enums import UserRole
from app.models.pet import Pet
from app.models.user import User
from app.schemas.common import Page, PaginationParams
from app.schemas.pet import PetCreate, PetRead, PetUpdate


def _list_conditions(user: User, owner_id: UUID | None, is_active: bool | None) -> list:
    if user.role == UserRole.CUSTOMER:
        # Customer ID always comes from the authenticated user, never from query params.
        conditions = [Pet.owner_id == user.id]
    elif user.role == UserRole.ADMIN:
        conditions = []
        if owner_id is not None:
            conditions.append(Pet.owner_id == owner_id)
    else:
        raise AppError(403, "FORBIDDEN", "You do not have permission to list pets.")

    if is_active is not None:
        conditions.append(Pet.is_active == is_active)
    return conditions


def list_pets(
    session: Session,
    user: User,
    params: PaginationParams,
    owner_id: UUID | None = None,
    is_active: bool | None = None,
) -> Page[PetRead]:
    conditions = _list_conditions(user, owner_id, is_active)
    total = session.exec(select(func.count(Pet.id)).where(*conditions)).one()
    pets = session.exec(
        select(Pet)
        .where(*conditions)
        .order_by(Pet.created_at.desc(), Pet.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page([PetRead.model_validate(pet) for pet in pets], total)


def get_pet_for_user(session: Session, pet_id: UUID, user: User) -> Pet:
    """Owner or ADMIN only; non-visible pets return 404 to avoid leaking existence."""
    if user.role not in (UserRole.CUSTOMER, UserRole.ADMIN):
        raise AppError(
            403, "FORBIDDEN", "You do not have permission to access this pet."
        )

    pet = session.get(Pet, pet_id)
    if pet is None or (user.role == UserRole.CUSTOMER and pet.owner_id != user.id):
        raise AppError(404, "RESOURCE_NOT_FOUND", "Pet not found.")
    return pet


def create_pet(payload: PetCreate, owner: User, session: Session) -> PetRead:
    pet = Pet(
        owner_id=owner.id,
        name=payload.name,
        species=payload.species,
        breed=payload.breed,
        date_of_birth=payload.date_of_birth,
        sex=payload.sex,
        weight_kg=Decimal(str(payload.weight_kg))
        if payload.weight_kg is not None
        else None,
        allergies=payload.allergies,
        medical_conditions=payload.medical_conditions,
        notes=payload.notes,
    )
    session.add(pet)
    session.commit()
    session.refresh(pet)
    return PetRead.model_validate(pet)


def update_pet(
    pet_id: UUID, payload: PetUpdate, user: User, session: Session
) -> PetRead:
    pet = get_pet_for_user(session, pet_id, user)
    # exclude_unset preserves PATCH semantics: an omitted field stays unchanged,
    # while an explicit null clears it.
    updates = payload.model_dump(exclude_unset=True)
    if updates.get("weight_kg") is not None:
        updates["weight_kg"] = Decimal(str(updates["weight_kg"]))
    for field, value in updates.items():
        setattr(pet, field, value)
    session.add(pet)
    session.commit()
    session.refresh(pet)
    return PetRead.model_validate(pet)
