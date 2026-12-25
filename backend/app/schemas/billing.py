"""Invoice, invoice item, and payment DTOs."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import InvoiceStatus, PaymentMethod, PaymentStatus


class InvoiceItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    description: str
    item_type: str
    quantity: float
    unit_price_paise: int
    line_total_paise: int


class PaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount_paise: int = Field(gt=0)
    method: PaymentMethod
    reference: str | None = Field(default=None, max_length=120)


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_id: UUID
    amount_paise: int
    method: PaymentMethod
    reference: str | None = None
    status: PaymentStatus
    received_at: datetime
    recorded_by: UUID | None = None


class InvoiceRead(BaseModel):
    """Matches the canonical Invoice DTO in API_CONTRACT.md section 3."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    invoice_number: str
    booking_id: UUID
    subtotal_paise: int
    discount_paise: int = 0
    tax_paise: int = 0
    total_paise: int
    amount_paid_paise: int = 0
    outstanding_paise: int
    status: InvoiceStatus
    due_at: datetime | None = None


class InvoiceDetailRead(InvoiceRead):
    items: list[InvoiceItemRead] = Field(default_factory=list)
    payments: list[PaymentRead] = Field(default_factory=list)


class PaymentRecordResponse(BaseModel):
    invoice: InvoiceDetailRead
    payment: PaymentRead
