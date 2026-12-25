"""Aggregator for all /api/v1 endpoint routers."""

from fastapi import APIRouter

from app.api.v1.endpoints import auth, catalogue, pets, vaccinations

router = APIRouter()
router.include_router(auth.router)
router.include_router(pets.router)
router.include_router(vaccinations.router)
router.include_router(catalogue.router)

# Additional endpoint routers (pets, services, bookings, daycare, billing, dashboard)
# are mounted here as each feature is implemented.
