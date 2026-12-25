"""Consistent JSON error responses for every failure path (API_CONTRACT.md section 1)."""

import logging

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.errors import AppError
from app.schemas.common import ErrorBody, ErrorDetail, ErrorResponse

logger = logging.getLogger(__name__)

STATUS_TO_CODE: dict[int, str] = {
    400: "BAD_REQUEST",
    401: "UNAUTHENTICATED",
    403: "FORBIDDEN",
    404: "RESOURCE_NOT_FOUND",
    405: "BAD_REQUEST",
    409: "BAD_REQUEST",
    422: "VALIDATION_ERROR",
}


def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content=exc.to_response().model_dump(mode="json"),
    )


def http_exception_handler(
    _request: Request, exc: StarletteHTTPException
) -> JSONResponse:
    code = STATUS_TO_CODE.get(
        exc.status_code, "BAD_REQUEST" if exc.status_code < 500 else "INTERNAL_ERROR"
    )
    message = (
        "An unexpected error occurred." if exc.status_code >= 500 else str(exc.detail)
    )
    response = ErrorResponse(error=ErrorBody(code=code, message=message))
    return JSONResponse(
        status_code=exc.status_code, content=response.model_dump(mode="json")
    )


def validation_exception_handler(
    _request: Request, exc: RequestValidationError
) -> JSONResponse:
    # Never echo `input` — request bodies may contain passwords or medical notes.
    details = [
        ErrorDetail(
            field=".".join(str(part) for part in error["loc"][1:]) or "body",
            issue=error["type"],
        )
        for error in exc.errors()
    ]
    response = ErrorResponse(
        error=ErrorBody(
            code="VALIDATION_ERROR",
            message="Request validation failed.",
            details=details,
        )
    )
    return JSONResponse(status_code=422, content=response.model_dump(mode="json"))


def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    logger.exception("Unhandled server error")
    response = ErrorResponse(
        error=ErrorBody(
            code="INTERNAL_ERROR",
            message="An unexpected error occurred.",
        )
    )
    return JSONResponse(status_code=500, content=response.model_dump(mode="json"))
