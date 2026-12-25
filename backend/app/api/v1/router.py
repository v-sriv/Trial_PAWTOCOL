"""Aggregator for all /api/v1 endpoint routers."""

from fastapi import APIRouter

router = APIRouter()

# Endpoint routers (auth, pets, services, bookings, daycare, billing) are
# mounted here as each feature is implemented.
