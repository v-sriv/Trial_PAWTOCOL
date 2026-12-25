"""Shared helpers for SQLModel table models."""

from datetime import UTC, datetime


def utc_now() -> datetime:
    """Return an aware UTC datetime for created_at/updated_at defaults."""
    return datetime.now(UTC)
