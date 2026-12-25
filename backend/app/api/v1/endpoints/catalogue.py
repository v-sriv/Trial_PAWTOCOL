"""Public catalogue reads and admin catalogue management endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import AdminUser, OptionalUser, SessionDep
from app.models.enums import ServiceCategory
from app.schemas.catalogue import (
    LocationCreate,
    LocationRead,
    LocationUpdate,
    ServiceCreate,
    ServiceRead,
    ServiceUpdate,
    ServiceVariantCreate,
    ServiceVariantRef,
    ServiceVariantUpdate,
)
from app.schemas.common import Page, PaginationParams
from app.services.catalogue_service import (
    create_location,
    create_service,
    create_variant,
    list_locations,
    list_services,
    update_location,
    update_service,
    update_variant,
)

router = APIRouter(tags=["catalogue"])


@router.get("/locations", response_model=Page[LocationRead])
def read_locations(
    params: Annotated[PaginationParams, Depends()], session: SessionDep
) -> Page[LocationRead]:
    return list_locations(session, params)


@router.post(
    "/locations", response_model=LocationRead, status_code=status.HTTP_201_CREATED
)
def add_location(
    payload: LocationCreate, _admin: AdminUser, session: SessionDep
) -> LocationRead:
    return create_location(payload, session)


@router.patch("/locations/{location_id}", response_model=LocationRead)
def patch_location(
    location_id: UUID, payload: LocationUpdate, _admin: AdminUser, session: SessionDep
) -> LocationRead:
    return update_location(location_id, payload, session)


@router.get("/services", response_model=Page[ServiceRead])
def read_services(
    params: Annotated[PaginationParams, Depends()],
    user: OptionalUser,
    session: SessionDep,
    category: ServiceCategory | None = None,
    location_id: UUID | None = None,
    is_active: bool | None = None,
) -> Page[ServiceRead]:
    return list_services(
        session,
        params,
        user,
        category=category,
        location_id=location_id,
        is_active=is_active,
    )


@router.post(
    "/services", response_model=ServiceRead, status_code=status.HTTP_201_CREATED
)
def add_service(
    payload: ServiceCreate, _admin: AdminUser, session: SessionDep
) -> ServiceRead:
    return create_service(payload, session)


@router.patch("/services/{service_id}", response_model=ServiceRead)
def patch_service(
    service_id: UUID, payload: ServiceUpdate, _admin: AdminUser, session: SessionDep
) -> ServiceRead:
    return update_service(service_id, payload, session)


@router.post(
    "/services/{service_id}/variants",
    response_model=ServiceVariantRef,
    status_code=status.HTTP_201_CREATED,
)
def add_service_variant(
    service_id: UUID,
    payload: ServiceVariantCreate,
    _admin: AdminUser,
    session: SessionDep,
) -> ServiceVariantRef:
    return create_variant(service_id, payload, session)


@router.patch("/service-variants/{variant_id}", response_model=ServiceVariantRef)
def patch_service_variant(
    variant_id: UUID,
    payload: ServiceVariantUpdate,
    _admin: AdminUser,
    session: SessionDep,
) -> ServiceVariantRef:
    return update_variant(variant_id, payload, session)
