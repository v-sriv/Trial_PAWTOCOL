"""Invoice listing and detail endpoints."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query, status

from app.core.dependencies import CurrentUser, SessionDep, StaffOrAdmin
from app.models.enums import InvoiceStatus
from app.schemas.billing import InvoiceDetailRead, PaymentCreate, PaymentRecordResponse
from app.schemas.common import Page, PaginationParams
from app.services.billing_service import (
    get_invoice_for_user,
    list_invoices,
    record_payment,
    to_invoice_detail_read,
)

router = APIRouter(prefix="/invoices", tags=["billing"])


@router.get("", response_model=Page[InvoiceDetailRead])
def read_invoices(
    params: Annotated[PaginationParams, Depends()],
    user: CurrentUser,
    session: SessionDep,
    status_filter: Annotated[InvoiceStatus | None, Query(alias="status")] = None,
    overdue: bool | None = None,
    from_at: Annotated[datetime | None, Query(alias="from")] = None,
    to_at: Annotated[datetime | None, Query(alias="to")] = None,
) -> Page[InvoiceDetailRead]:
    return list_invoices(
        session,
        user,
        params,
        status=status_filter,
        overdue=overdue,
        from_at=from_at,
        to_at=to_at,
    )


@router.get("/{invoice_id}", response_model=InvoiceDetailRead)
def read_invoice(
    invoice_id: UUID, user: CurrentUser, session: SessionDep
) -> InvoiceDetailRead:
    return to_invoice_detail_read(
        session, get_invoice_for_user(session, invoice_id, user)
    )


@router.post(
    "/{invoice_id}/payments",
    response_model=PaymentRecordResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_payment(
    invoice_id: UUID,
    payload: PaymentCreate,
    staff: StaffOrAdmin,
    session: SessionDep,
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> PaymentRecordResponse:
    return record_payment(session, invoice_id, staff, payload, idempotency_key)
