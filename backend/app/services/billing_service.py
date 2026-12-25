"""Invoice reads and role-scoped billing queries."""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, or_
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.billing import Invoice, InvoiceItem, Payment
from app.models.booking import Booking
from app.models.enums import InvoiceStatus, PaymentStatus, UserRole
from app.models.user import User
from app.schemas.billing import (
    InvoiceDetailRead,
    InvoiceItemRead,
    PaymentCreate,
    PaymentRead,
    PaymentRecordResponse,
)
from app.schemas.booking import utc_datetime
from app.schemas.common import ErrorDetail, Page, PaginationParams
from app.services.invoice_service import derive_invoice_status, to_invoice_read


def to_invoice_detail_read(session: Session, invoice: Invoice) -> InvoiceDetailRead:
    """Assemble the canonical invoice DTO with its items and payments."""
    items = session.exec(
        select(InvoiceItem).where(InvoiceItem.invoice_id == invoice.id)
    ).all()
    payments = session.exec(
        select(Payment)
        .where(Payment.invoice_id == invoice.id)
        .order_by(Payment.received_at)
    ).all()
    base = to_invoice_read(invoice).model_dump()
    return InvoiceDetailRead(
        **base,
        items=[InvoiceItemRead.model_validate(item) for item in items],
        payments=[PaymentRead.model_validate(payment) for payment in payments],
    )


def get_invoice_for_user(session: Session, invoice_id: UUID, user: User) -> Invoice:
    """Return the invoice only if the user's role grants access; otherwise 404."""
    invoice = session.get(Invoice, invoice_id)
    if invoice is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Invoice not found.")
    if user.role == UserRole.ADMIN:
        return invoice
    if user.role == UserRole.CUSTOMER and invoice.customer_id == user.id:
        return invoice
    if user.role == UserRole.STAFF:
        assigned = session.exec(
            select(Booking.id).where(
                Booking.id == invoice.booking_id, Booking.staff_id == user.id
            )
        ).first()
        if assigned is not None:
            return invoice
    raise AppError(404, "RESOURCE_NOT_FOUND", "Invoice not found.")


def list_invoices(
    session: Session,
    user: User,
    params: PaginationParams,
    status: InvoiceStatus | None = None,
    overdue: bool | None = None,
    from_at: datetime | None = None,
    to_at: datetime | None = None,
) -> Page[InvoiceDetailRead]:
    try:
        from_at = utc_datetime(from_at) if from_at is not None else None
        to_at = utc_datetime(to_at) if to_at is not None else None
    except ValueError:
        raise AppError(
            422, "VALIDATION_ERROR", "from and to must include a timezone offset."
        ) from None
    if from_at is not None and to_at is not None and from_at > to_at:
        raise AppError(400, "BAD_REQUEST", "from cannot be later than to.")

    conditions = []
    if user.role == UserRole.CUSTOMER:
        conditions.append(Invoice.customer_id == user.id)
    elif user.role == UserRole.STAFF:
        conditions.append(
            Invoice.booking_id.in_(
                select(Booking.id).where(Booking.staff_id == user.id)
            )
        )

    if status is not None:
        conditions.append(Invoice.status == status)
    if from_at is not None:
        conditions.append(Invoice.created_at >= from_at)
    if to_at is not None:
        conditions.append(Invoice.created_at <= to_at)
    if overdue is not None:
        now = datetime.now(UTC)
        is_overdue = (
            Invoice.due_at.is_not(None)
            & (Invoice.due_at < now)
            & (Invoice.total_paise - Invoice.amount_paid_paise > 0)
        )
        conditions.append(
            is_overdue if overdue else or_(~is_overdue, Invoice.due_at.is_(None))
        )

    total = session.exec(select(func.count(Invoice.id)).where(*conditions)).one()
    invoices = session.exec(
        select(Invoice)
        .where(*conditions)
        .order_by(Invoice.created_at.desc(), Invoice.id)
        .offset(params.offset)
        .limit(params.page_size)
    ).all()
    return params.build_page(
        [to_invoice_detail_read(session, invoice) for invoice in invoices], total
    )


def record_payment(
    session: Session,
    invoice_id: UUID,
    user: User,
    payload: PaymentCreate,
    idempotency_key: str | None = None,
) -> PaymentRecordResponse:
    """Atomically record a payment and derive the invoice balance/status."""
    if user.role not in (UserRole.STAFF, UserRole.ADMIN):
        raise AppError(403, "FORBIDDEN", "Only staff or admins can record payments.")

    # Lock the invoice row on Postgres so concurrent payments cannot both pass the check.
    invoice = session.exec(
        select(Invoice).where(Invoice.id == invoice_id).with_for_update()
    ).first()
    if invoice is None:
        raise AppError(404, "RESOURCE_NOT_FOUND", "Invoice not found.")

    if idempotency_key is not None:
        existing = session.exec(
            select(Payment).where(Payment.idempotency_key == idempotency_key)
        ).first()
        if existing is not None:
            if existing.invoice_id != invoice.id:
                raise AppError(
                    409,
                    "BAD_REQUEST",
                    "Idempotency-Key was already used for a different invoice.",
                )
            return PaymentRecordResponse(
                invoice=to_invoice_detail_read(session, invoice),
                payment=PaymentRead.model_validate(existing),
            )

    outstanding = max(0, invoice.total_paise - invoice.amount_paid_paise)
    if outstanding == 0:
        raise AppError(409, "INVOICE_ALREADY_PAID", "Invoice is already paid in full.")
    if payload.amount_paise > outstanding:
        raise AppError(
            422,
            "PAYMENT_EXCEEDS_BALANCE",
            "Payment amount exceeds the outstanding invoice balance.",
            [ErrorDetail(field="amount_paise", issue="payment_exceeds_balance")],
        )

    payment = Payment(
        invoice_id=invoice.id,
        amount_paise=payload.amount_paise,
        method=payload.method,
        reference=payload.reference,
        status=PaymentStatus.RECORDED,
        recorded_by=user.id,
        idempotency_key=idempotency_key,
    )
    session.add(payment)
    invoice.amount_paid_paise += payload.amount_paise
    invoice.status = derive_invoice_status(
        invoice.total_paise, invoice.amount_paid_paise
    )
    session.add(invoice)
    session.commit()
    session.refresh(payment)
    session.refresh(invoice)
    return PaymentRecordResponse(
        invoice=to_invoice_detail_read(session, invoice),
        payment=PaymentRead.model_validate(payment),
    )
