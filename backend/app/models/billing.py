"""Invoices, invoice items, and payments tables."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    DateTime,
    Index,
    Numeric,
)
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field, SQLModel

from app.models.base import utc_now
from app.models.enums import InvoiceStatus, PaymentMethod, PaymentStatus


class Invoice(SQLModel, table=True):
    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint("subtotal_paise >= 0", name="ck_invoices_subtotal_nonnegative"),
        CheckConstraint("discount_paise >= 0", name="ck_invoices_discount_nonnegative"),
        CheckConstraint("tax_paise >= 0", name="ck_invoices_tax_nonnegative"),
        CheckConstraint("total_paise >= 0", name="ck_invoices_total_nonnegative"),
        CheckConstraint(
            "amount_paid_paise >= 0", name="ck_invoices_amount_paid_nonnegative"
        ),
        CheckConstraint(
            "amount_paid_paise <= total_paise", name="ck_invoices_paid_not_exceed_total"
        ),
        Index("ix_invoices_customer_status_due", "customer_id", "status", "due_at"),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    booking_id: UUID = Field(
        foreign_key="bookings.id", unique=True, index=True, nullable=False
    )
    customer_id: UUID = Field(foreign_key="users.id", index=True, nullable=False)
    invoice_number: str = Field(max_length=40, unique=True, index=True, nullable=False)
    subtotal_paise: int = Field(sa_type=BigInteger, nullable=False)
    discount_paise: int = Field(default=0, sa_type=BigInteger, nullable=False)
    tax_paise: int = Field(default=0, sa_type=BigInteger, nullable=False)
    total_paise: int = Field(sa_type=BigInteger, nullable=False)
    amount_paid_paise: int = Field(default=0, sa_type=BigInteger, nullable=False)
    status: InvoiceStatus = Field(
        sa_column=Column(
            SAEnum(InvoiceStatus, name="invoice_status", native_enum=True),
            nullable=False,
            default=InvoiceStatus.DRAFT,
        )
    )
    due_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    updated_at: datetime = Field(
        default_factory=utc_now,
        sa_type=DateTime(timezone=True),
        nullable=False,
        sa_column_kwargs={"onupdate": utc_now},
    )


class InvoiceItem(SQLModel, table=True):
    __tablename__ = "invoice_items"

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    invoice_id: UUID = Field(foreign_key="invoices.id", index=True, nullable=False)
    description: str = Field(max_length=255, nullable=False)
    item_type: str = Field(max_length=40, nullable=False)
    quantity: Decimal = Field(
        default=Decimal("1.00"), sa_column=Column(Numeric(8, 2), nullable=False)
    )
    unit_price_paise: int = Field(sa_type=BigInteger, nullable=False)
    line_total_paise: int = Field(sa_type=BigInteger, nullable=False)


class Payment(SQLModel, table=True):
    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount_paise > 0", name="ck_payments_amount_positive"),
        Index("ix_payments_invoice_status", "invoice_id", "status"),
    )

    id: UUID = Field(default_factory=uuid4, primary_key=True)
    invoice_id: UUID = Field(foreign_key="invoices.id", nullable=False)
    amount_paise: int = Field(sa_type=BigInteger, nullable=False)
    method: PaymentMethod = Field(
        sa_column=Column(
            SAEnum(PaymentMethod, name="payment_method", native_enum=True),
            nullable=False,
        )
    )
    reference: str | None = Field(default=None, max_length=120)
    status: PaymentStatus = Field(
        sa_column=Column(
            SAEnum(PaymentStatus, name="payment_status", native_enum=True),
            nullable=False,
            default=PaymentStatus.RECORDED,
        )
    )
    received_at: datetime = Field(
        default_factory=utc_now, sa_type=DateTime(timezone=True), nullable=False
    )
    recorded_by: UUID | None = Field(default=None, foreign_key="users.id", index=True)
    idempotency_key: str | None = Field(
        default=None, max_length=100, unique=True, index=True
    )
