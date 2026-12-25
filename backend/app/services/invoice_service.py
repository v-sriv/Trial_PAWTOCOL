"""Invoice generation and arithmetic; billing endpoints extend this module."""

from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import func
from sqlmodel import Session, select

from app.core.errors import AppError
from app.models.billing import Invoice, InvoiceItem
from app.models.booking import Booking
from app.models.catalogue import Service, ServiceVariant
from app.models.enums import InvoiceStatus
from app.schemas.billing import InvoiceRead


def to_invoice_read(invoice: Invoice) -> InvoiceRead:
    """Assemble the canonical Invoice DTO, including the derived outstanding balance."""
    return InvoiceRead(
        id=invoice.id,
        invoice_number=invoice.invoice_number,
        booking_id=invoice.booking_id,
        subtotal_paise=invoice.subtotal_paise,
        discount_paise=invoice.discount_paise,
        tax_paise=invoice.tax_paise,
        total_paise=invoice.total_paise,
        amount_paid_paise=invoice.amount_paid_paise,
        outstanding_paise=max(0, invoice.total_paise - invoice.amount_paid_paise),
        status=invoice.status,
        due_at=invoice.due_at,
    )


def _next_invoice_number(session: Session) -> str:
    prefix = f"PW-{datetime.now(UTC).year}-"
    count = session.exec(
        select(func.count(Invoice.id)).where(Invoice.invoice_number.like(f"{prefix}%"))
    ).one()
    return f"{prefix}{count + 1:05d}"


def derive_invoice_status(total_paise: int, amount_paid_paise: int) -> InvoiceStatus:
    """Invoice status is derived from amounts; OVERDUE is a time-derived filter."""
    if total_paise <= 0:
        return InvoiceStatus.DRAFT
    if amount_paid_paise >= total_paise:
        return InvoiceStatus.PAID
    if amount_paid_paise > 0:
        return InvoiceStatus.PARTIALLY_PAID
    return InvoiceStatus.DRAFT


def _line_specs(
    session: Session, booking: Booking, extra_charge_paise: int
) -> list[tuple[str, str, int]]:
    service = session.get(Service, booking.service_id)
    specs = [("SERVICE", service.name, booking.base_price_snapshot_paise)]
    if booking.variant_id is not None or booking.variant_price_snapshot_paise > 0:
        variant = (
            session.get(ServiceVariant, booking.variant_id)
            if booking.variant_id is not None
            else None
        )
        specs.append(
            (
                "VARIANT",
                variant.name if variant is not None else "Service variant",
                booking.variant_price_snapshot_paise,
            )
        )
    if extra_charge_paise > 0:
        specs.append(
            ("DAYCARE_EXTRA", "Daycare late pick-up charge", extra_charge_paise)
        )
    return specs


def ensure_invoice_for_booking(
    session: Session, booking: Booking, extra_charge_paise: int = 0
) -> Invoice:
    """Idempotent: one invoice per booking, with line items and totals recalculated."""
    invoice = session.exec(
        select(Invoice).where(Invoice.booking_id == booking.id)
    ).first()
    if invoice is None:
        invoice = Invoice(
            booking_id=booking.id,
            customer_id=booking.customer_id,
            invoice_number=_next_invoice_number(session),
            subtotal_paise=0,
            discount_paise=0,
            tax_paise=0,
            total_paise=0,
            amount_paid_paise=0,
            status=InvoiceStatus.DRAFT,
            due_at=booking.starts_at,
        )
        session.add(invoice)
        session.flush()

    specs = _line_specs(session, booking, extra_charge_paise)

    for item in session.exec(
        select(InvoiceItem).where(InvoiceItem.invoice_id == invoice.id)
    ).all():
        session.delete(item)
    session.flush()

    for item_type, description, amount in specs:
        session.add(
            InvoiceItem(
                invoice_id=invoice.id,
                description=description,
                item_type=item_type,
                quantity=Decimal("1.00"),
                unit_price_paise=amount,
                line_total_paise=amount,
            )
        )

    subtotal = sum(amount for _, _, amount in specs)
    total = subtotal - invoice.discount_paise + invoice.tax_paise
    if total < 0:
        raise AppError(400, "BAD_REQUEST", "Invoice total cannot be negative.")
    if invoice.amount_paid_paise > total:
        raise AppError(
            409, "BAD_REQUEST", "Amount already paid exceeds the recalculated total."
        )

    invoice.subtotal_paise = subtotal
    invoice.total_paise = total
    invoice.status = derive_invoice_status(total, invoice.amount_paid_paise)
    session.add(invoice)
    return invoice
