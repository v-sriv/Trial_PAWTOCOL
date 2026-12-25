"""Daycare check-out response."""

from pydantic import BaseModel

from app.schemas.billing import InvoiceRead
from app.schemas.booking import BookingRead


class DaycareCheckoutResponse(BaseModel):
    booking: BookingRead
    invoice: InvoiceRead
    extra_charge_paise: int
