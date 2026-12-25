"""Catalogue business rules: locations, services, service-location links, and variants."""

from uuid import UUID

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.catalogue import Location, Service, ServiceLocation, ServiceVariant
from app.models.enums import ServiceCategory, UserRole
from app.models.user import User
from app.schemas.catalogue import (
    LocationCreate,
    LocationRead,
    LocationRef,
    LocationUpdate,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    ServiceVariantCreate,
    ServiceVariantRef,
    ServiceVariantUpdate,
)
from app.schemas.common import Page, PaginationParams


def _require_locations(session: Session, location_ids: list[UUID]) -> list[Location]:
    if not location_ids:
        return []
    unique_ids = list(dict.fromkeys(location_ids))
    locations = session.exec(select(Location).where(Location.id.in_(unique_ids))).all()
    if len(locations) != len(unique_ids):
        raise AppError(
            404, "RESOURCE_NOT_FOUND", "One or more locations were not found."
        )
    return locations


def _build_service_read(
    session: Session, service: Service, include_inactive: bool
) -> ServiceRead:
    location_query = (
        select(Location)
        .join(ServiceLocation, ServiceLocation.location_id == Location.id)
        .where(ServiceLocation.service_id == service.id)
    )
    variant_query = select(ServiceVariant).where(
        ServiceVariant.service_id == service.id
    )
    if not include_inactive:
        location_query = location_query.where(Location.is_active.is_(True))
        variant_query = variant_query.where(ServiceVariant.is_active.is_(True))

    locations = [
        LocationRef.model_validate(loc) for loc in session.exec(location_query).all()
    ]
    variants = [
        ServiceVariantRef.model_validate(variant)
        for variant in session.exec(variant_query).all()
    ]
    return ServiceRead.model_validate(service).model_copy(
        update={"locations": locations, "variants": variants}
    )


# --- Locations ---


def list_locations(session: Session, params: PaginationParams) -> Page[LocationRead]:
    condition = Location.is_active.is_(True)
    total = session.exec(select(func.count(Location.id)).where(condition)).one()
    locations = session.exec(
        select(Location)
        .where(condition)
        .order_by(Location.name, Location.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page(
        [LocationRead.model_validate(loc) for loc in locations], total
    )


def create_location(payload: LocationCreate, session: Session) -> LocationRead:
    location = Location(**payload.model_dump())
    session.add(location)
    session.commit()
    session.refresh(location)
    return LocationRead.model_validate(location)


def update_location(
    location_id: UUID, payload: LocationUpdate, session: Session
) -> LocationRead:
    location = session.get(Location, location_id)
    if location is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Location not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(location, field, value)
    session.add(location)
    session.commit()
    session.refresh(location)
    return LocationRead.model_validate(location)


# --- Services ---


def list_services(
    session: Session,
    params: PaginationParams,
    user: User | None,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
    is_active: bool | None = None,
) -> Page[ServiceRead]:
    conditions = []
    if user is not None and user.role == UserRole.ADMIN:
        if is_active is not None:
            conditions.append(Service.is_active == is_active)
        include_inactive = True
    else:
        # Public and customer views only expose active services.
        conditions.append(Service.is_active.is_(True))
        include_inactive = False

    if category is not None:
        conditions.append(Service.category == category)
    if location_id is not None:
        conditions.append(
            Service.id.in_(
                select(ServiceLocation.service_id).where(
                    ServiceLocation.location_id == location_id
                )
            )
        )

    total = session.exec(select(func.count(Service.id)).where(*conditions)).one()
    services = session.exec(
        select(Service)
        .where(*conditions)
        .order_by(Service.name, Service.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page(
        [
            _build_service_read(session, service, include_inactive)
            for service in services
        ],
        total,
    )


def create_service(payload: ServiceCreate, session: Session) -> ServiceRead:
    _require_locations(session, payload.location_ids)
    data = payload.model_dump(exclude={"location_ids"})
    service = Service(**data)
    session.add(service)
    session.flush()
    for location_id in dict.fromkeys(payload.location_ids):
        session.add(ServiceLocation(service_id=service.id, location_id=location_id))
    session.commit()
    session.refresh(service)
    return _build_service_read(session, service, include_inactive=True)


def update_service(
    service_id: UUID, payload: ServiceUpdate, session: Session
) -> ServiceRead:
    service = session.get(Service, service_id)
    if service is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Service not found.")

    updates = payload.model_dump(exclude_unset=True, exclude={"location_ids"})
    for field, value in updates.items():
        setattr(service, field, value)

    if "location_ids" in payload.model_fields_set:
        location_ids = payload.location_ids or []
        _require_locations(session, location_ids)
        existing = session.exec(
            select(ServiceLocation).where(ServiceLocation.service_id == service_id)
        ).all()
        for link in existing:
            session.delete(link)
        session.flush()
        for location_id in dict.fromkeys(location_ids):
            session.add(ServiceLocation(service_id=service_id, location_id=location_id))

    session.add(service)
    session.commit()
    session.refresh(service)
    return _build_service_read(session, service, include_inactive=True)


# --- Service variants ---


def create_variant(
    service_id: UUID, payload: ServiceVariantCreate, session: Session
) -> ServiceVariantRef:
    if session.get(Service, service_id) is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Service not found.")
    variant = ServiceVariant(service_id=service_id, **payload.model_dump())
    session.add(variant)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise AppError(
            409,
            "BAD_REQUEST",
            "A variant with this name already exists for this service.",
        ) from None
    session.refresh(variant)
    return ServiceVariantRef.model_validate(variant)


def update_variant(
    variant_id: UUID, payload: ServiceVariantUpdate, session: Session
) -> ServiceVariantRef:
    variant = session.get(ServiceVariant, variant_id)
    if variant is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Service variant not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(variant, field, value)
    session.add(variant)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise AppError(
            409,
            "BAD_REQUEST",
            "A variant with this name already exists for this service.",
        ) from None
    session.refresh(variant)
    return ServiceVariantRef.model_validate(variant)
