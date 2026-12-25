"""Single import point for SQLModel metadata.

Alembic's env.py imports this module so every table model is registered on
SQLModel.metadata before autogenerate compares it against the database.
Add new model imports here as the models package grows.
"""

from sqlmodel import SQLModel

__all__ = ["SQLModel"]
