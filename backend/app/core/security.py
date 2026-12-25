"""Argon2id password hashing and JWT creation/verification."""

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import Settings
from app.models.enums import UserRole

# argon2-cffi defaults to Argon2id; pin Type.ID explicitly per AGENT.md section 3.
_password_hasher = PasswordHasher(type=Type.ID)


def hash_password(plaintext: str) -> str:
    return _password_hasher.hash(plaintext)


def verify_password(plaintext: str, password_hash: str) -> bool:
    """Return False for wrong passwords or malformed hashes; never leak hashing details."""
    try:
        return _password_hasher.verify(password_hash, plaintext)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def create_access_token(user_id: UUID, role: UserRole, settings: Settings) -> str:
    """Create a bearer token containing only sub, role, iat, and exp (AGENT.md section 6)."""
    now = datetime.now(UTC)
    expires_at = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role.value,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(
        payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM
    )


def decode_access_token(token: str, settings: Settings) -> dict[str, Any]:
    """Validate signature, expiration, and required claims; raises jwt.PyJWTError on failure."""
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["sub", "role", "iat", "exp"]},
    )
