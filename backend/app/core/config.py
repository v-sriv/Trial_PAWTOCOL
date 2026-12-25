"""Typed application settings loaded from environment variables or a local .env file."""

from functools import lru_cache
from typing import Annotated, Any, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_V1_PREFIX = "/api/v1"
DEV_JWT_SECRET = "dev-only-insecure-secret-do-not-use-in-production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/pawtocol"
    ENVIRONMENT: Literal["development", "production"] = "development"
    JWT_SECRET_KEY: str = DEV_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    CORS_ORIGINS: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    # Explicit daycare policy: required vaccination names (uppercase, comma-separated).
    REQUIRED_DAYCARE_VACCINATIONS: Annotated[list[str], NoDecode] = [
        "RABIES",
        "DHPP",
    ]
    # Daycare late pick-up policy: free grace window, then per started hour.
    DAYCARE_GRACE_MINUTES: int = 15
    DAYCARE_EXTRA_CHARGE_PER_HOUR_PAISE: int = 5000

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_psycopg_driver(cls, value: Any) -> Any:
        if isinstance(value, str) and value.startswith("postgresql://"):
            return value.replace("postgresql://", "postgresql+psycopg://", 1)
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> Any:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("REQUIRED_DAYCARE_VACCINATIONS", mode="before")
    @classmethod
    def parse_required_vaccinations(cls, value: Any) -> Any:
        if isinstance(value, str):
            return [name.strip().upper() for name in value.split(",") if name.strip()]
        if isinstance(value, list):
            return [str(name).strip().upper() for name in value if str(name).strip()]
        return value

    @model_validator(mode="after")
    def enforce_production_safety(self) -> "Settings":
        if self.ENVIRONMENT != "production":
            return self
        if self.JWT_SECRET_KEY == DEV_JWT_SECRET or len(self.JWT_SECRET_KEY) < 32:
            raise ValueError(
                "JWT_SECRET_KEY must be a real secret of at least 32 characters in production"
            )
        if "*" in self.CORS_ORIGINS:
            raise ValueError("CORS_ORIGINS must list exact origins in production")
        return self

    @property
    def docs_enabled(self) -> bool:
        return self.ENVIRONMENT == "development"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings; callable as a FastAPI dependency for easy test overrides."""
    return Settings()
