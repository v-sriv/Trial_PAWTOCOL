/**
 * Formatting helpers adhering to PAWTOCOL conventions:
 * - Money is always stored/transmitted in integer paise (99900 -> ₹999.00).
 * - Timestamps are UTC ISO 8601 in payloads and rendered in user's local timezone.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatPaise(paise: number): string {
  const safe = Number.isFinite(paise) ? paise : 0
  return inrFormatter.format(safe / 100)
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100)
}

export function paiseToRupees(paise: number): number {
  return Number((paise / 100).toFixed(2))
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatTimeRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startsAt} – ${endsAt}`
  }
  const datePart = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(start)
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${datePart} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  // Handle YYYY-MM-DD safely without timezone drift
  const parts = dateStr.split('T')[0].split('-').map(Number)
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const localDate = new Date(parts[0], parts[1] - 1, parts[2])
    return new Intl.DateTimeFormat(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(localDate)
  }
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins === 0 ? `${hrs} hr${hrs > 1 ? 's' : ''}` : `${hrs}h ${mins}m`
}

export function calculateAgeLabel(dateOfBirth: string | null | undefined): string {
  if (!dateOfBirth) return 'Age unknown'
  const [y, m, d] = dateOfBirth.split('-').map(Number)
  if (!y || !m || !d) return 'Age unknown'
  const dob = new Date(y, m - 1, d)
  const now = new Date()
  let months = (now.getFullYear() - dob.getFullYear()) * 12 + (now.getMonth() - dob.getMonth())
  if (now.getDate() < dob.getDate()) months -= 1
  if (months < 0) return 'Newborn'
  if (months < 12) return `${months} mo`
  const years = Math.floor(months / 12)
  const remMonths = months % 12
  return remMonths > 0 ? `${years}y ${remMonths}m` : `${years} yr${years > 1 ? 's' : ''}`
}

export function toLocalDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function toLocalDateTimeInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function localDateTimeToUtcIso(localDateTime: string): string {
  const d = new Date(localDateTime)
  return d.toISOString()
}
