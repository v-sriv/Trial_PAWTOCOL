"""Application-level error type carrying a contract-compliant error code."""

from app.schemas.common import ErrorBody, ErrorDetail, ErrorResponse


class AppError(Exception):
    """Business/authorization error rendered using the standard error envelope."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: list[ErrorDetail] | None = None,
    ) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or []
        super().__init__(message)

    def to_response(self) -> ErrorResponse:
        return ErrorResponse(
            error=ErrorBody(
                code=self.code,
                message=self.message,
                details=self.details,
            )
        )
