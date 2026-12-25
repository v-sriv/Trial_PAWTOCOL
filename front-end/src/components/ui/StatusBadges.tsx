import type {
  BookingStatus,
  InvoiceStatus,
  ServiceCategory,
  VaccinationStatus,
} from '../../api/types'
import { Badge, type BadgeTone } from './index'

const BOOKING_TONES: Record<BookingStatus, { tone: BadgeTone; label: string }> = {
  REQUESTED: { tone: 'warning', label: 'Requested' },
  CONFIRMED: { tone: 'info', label: 'Confirmed' },
  IN_PROGRESS: { tone: 'brand', label: 'In Progress' },
  COMPLETED: { tone: 'success', label: 'Completed' },
  CANCELLED: { tone: 'neutral', label: 'Cancelled' },
  REJECTED: { tone: 'danger', label: 'Rejected' },
  NO_SHOW: { tone: 'danger', label: 'No Show' },
}

const INVOICE_TONES: Record<InvoiceStatus, { tone: BadgeTone; label: string }> = {
  DRAFT: { tone: 'neutral', label: 'Draft' },
  CONFIRMED: { tone: 'info', label: 'Unpaid' },
  PARTIALLY_PAID: { tone: 'warning', label: 'Partially Paid' },
  PAID: { tone: 'success', label: 'Paid' },
  OVERDUE: { tone: 'danger', label: 'Overdue' },
  VOID: { tone: 'neutral', label: 'Void' },
}

const VAX_TONES: Record<VaccinationStatus, { tone: BadgeTone; label: string }> = {
  COMPLETED: { tone: 'success', label: 'Up to Date' },
  DUE_SOON: { tone: 'warning', label: 'Due Soon' },
  OVERDUE: { tone: 'danger', label: 'Overdue' },
}

const CATEGORY_TONES: Record<ServiceCategory, { tone: BadgeTone; label: string }> = {
  GROOMING: { tone: 'accent', label: 'Grooming' },
  DAYCARE: { tone: 'brand', label: 'Daycare' },
  WELLNESS: { tone: 'info', label: 'Wellness' },
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const cfg = BOOKING_TONES[status]
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const cfg = INVOICE_TONES[status]
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}

export function VaccinationStatusBadge({ status }: { status: VaccinationStatus }) {
  const cfg = VAX_TONES[status]
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}

export function CategoryBadge({ category }: { category: ServiceCategory }) {
  const cfg = CATEGORY_TONES[category]
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}
