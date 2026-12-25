"""Vaccination records and derived due/overdue status."""

from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.enums import UserRole, VaccinationStatus
from app.models.pet import Pet, Vaccination
from app.models.user import User
from app.schemas.common import Page, PaginationParams
from app.schemas.pet import VaccinationCreate, VaccinationRead

# Doses due within this window are reported as DUE_SOON (DATABASE_SCHEMA.md section 2).
DUE_SOON_DAYS = 30


def derive_vaccination_status(
    next_due_on: date | None, today: date
) -> VaccinationStatus:
    """Persist only COMPLETED; derive DUE_SOON/OVERDUE from next_due_on at read time."""
    if next_due_on is None:
        return VaccinationStatus.COMPLETED
    if next_due_on < today:
        return VaccinationStatus.OVERDUE
    if next_due_on <= today + timedelta(days=DUE_SOON_DAYS):
        return VaccinationStatus.DUE_SOON
    return VaccinationStatus.COMPLETED


def to_vaccination_read(record: Vaccination, today: date) -> VaccinationRead:
    return VaccinationRead.model_validate(record).model_copy(
        update={"status": derive_vaccination_status(record.next_due_on, today)}
    )


def _require_pet_access(session: Session, pet_id: UUID, user: User) -> Pet:
    if user.role not in (UserRole.CUSTOMER, UserRole.STAFF, UserRole.ADMIN):
        raise AppError(403, "FORBIDDEN", "You do not have permission to view this pet.")

    pet = session.get(Pet, pet_id)
    if pet is None or (user.role == UserRole.CUSTOMER and pet.owner_id != user.id):
        raise AppError(404, "RESOURCE_NOT_FOUND", "Pet not found.")
    return pet


def list_pet_vaccinations(
    session: Session, pet_id: UUID, user: User, params: PaginationParams
) -> Page[VaccinationRead]:
    _require_pet_access(session, pet_id, user)
    today = date.today()
    total = session.exec(
        select(func.count(Vaccination.id)).where(Vaccination.pet_id == pet_id)
    ).one()
    records = session.exec(
        select(Vaccination)
        .where(Vaccination.pet_id == pet_id)
        .order_by(
            Vaccination.next_due_on.desc().nullslast(), Vaccination.created_at.desc()
        )
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page([to_vaccination_read(r, today) for r in records], total)


def create_vaccination(
    session: Session, pet_id: UUID, payload: VaccinationCreate, staff: User
) -> VaccinationRead:
    pet = session.get(Pet, pet_id)
    if pet is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Pet not found.")

    record = Vaccination(
        pet_id=pet_id,
        vaccination_name=payload.vaccination_name,
        administered_on=payload.administered_on,
        next_due_on=payload.next_due_on,
        status=VaccinationStatus.COMPLETED,
        veterinarian_notes=payload.veterinarian_notes,
        recorded_by=staff.id,
    )
    session.add(record)
    session.commit()
    session.refresh(record)
    return to_vaccination_read(record, date.today())


def list_due_vaccinations(
    session: Session,
    user: User,
    params: PaginationParams,
    from_date: date | None = None,
    to_date: date | None = None,
) -> Page[VaccinationRead]:
    """Overdue or due-soon doses, optionally narrowed by a next_due_on window."""
    if user.role not in (UserRole.ADMIN, UserRole.STAFF):
        raise AppError(
            403, "FORBIDDEN", "You do not have permission to view due vaccinations."
        )
    if from_date is not None and to_date is not None and from_date > to_date:
        raise AppError(400, "BAD_REQUEST", "from cannot be later than to.")

    today = date.today()
    conditions = [
        Vaccination.next_due_on.is_not(None),
        Vaccination.next_due_on <= today + timedelta(days=DUE_SOON_DAYS),
    ]
    if from_date is not None:
        conditions.append(Vaccination.next_due_on >= from_date)
    if to_date is not None:
        conditions.append(Vaccination.next_due_on <= to_date)

    total = session.exec(select(func.count(Vaccination.id)).where(*conditions)).one()
    records = session.exec(
        select(Vaccination)
        .where(*conditions)
        .order_by(Vaccination.next_due_on, Vaccination.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page([to_vaccination_read(r, today) for r in records], total)
