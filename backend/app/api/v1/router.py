"""Aggregator for all /api/v1 endpoint routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    billing,
    bookings,
    catalogue,
    daycare,
    pets,
    staff,
    vaccinations,
)

router = APIRouter()
router.include_router(auth.router)
router.include_router(pets.router)
router.include_router(vaccinations.router)
router.include_router(catalogue.router)
router.include_router(staff.router)
router.include_router(bookings.router)
router.include_router(daycare.router)
router.include_router(billing.router)

# Additional endpoint routers (dashboard) are mounted here as each feature is implemented.
