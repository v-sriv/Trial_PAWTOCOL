"""SQLAlchemy engine and request-scoped SQLModel session dependency."""

from collections.abc import Generator

from sqlalchemy import Engine, create_engine
from sqlmodel import Session

from app.core.config import get_settings

settings = get_settings()

engine: Engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
)


def get_session() -> Generator[Session, None, None]:
    """Yield one database session per request and always close it."""
    with Session(engine) as session:
        yield session
