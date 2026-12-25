import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  LogIn,
  LogOut,
  Play,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'
import { api } from '../../api/client'
import { ApiError, type BookingStatus } from '../../api/types'
import {
  Alert,
  Button,
  Card,
  LoadingSkeleton,
  PageHeader,
} from '../../components/ui'
import {
  BookingStatusBadge,
  CategoryBadge,
  VaccinationStatusBadge,
} from '../../components/ui/StatusBadges'
import { useToast } from '../../components/ui/ToastProvider'
import { RescheduleModal } from '../../features/bookings/RescheduleModal'
import { VaccinationModal } from '../../features/pets/VaccinationModal'
import { calculateAgeLabel, formatDate, formatDateTime, formatPaise, formatTimeRange } from '../../lib/format'

export function StaffBookingDetailPage() {
  const { bookingId } = useParams<{ bookingId: string }>()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [vaxModalOpen, setVaxModalOpen] = useState(false)
  const [gateError, setGateError] = useState<ApiError | null>(null)

  const bookingQuery = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => api.getBooking(bookingId!),
    enabled: Boolean(bookingId),
  })

  const booking = bookingQuery.data

  const petQuery = useQuery({
    queryKey: ['pet', booking?.pet.id],
    queryFn: () => api.getPet(booking!.pet.id),
    enabled: Boolean(booking?.pet.id),
    retry: false,
  })

  const vaxQuery = useQuery({
    queryKey: ['pet-vaccinations', booking?.pet.id],
    queryFn: () => api.listPetVaccinations(booking!.pet.id),
    enabled: Boolean(booking?.pet.id),
  })

  const statusMutation = useMutation({
    mutationFn: (nextStatus: BookingStatus) =>
      api.updateBookingStatus(booking!.id, { status: nextStatus }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['booking', bookingId] })
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      toast.success(`Booking updated to ${updated.status.replace('_', ' ')}`)
    },
    onError: (err) => {
      toast.error('Action failed', err instanceof ApiError ? err.message : 'Unexpected error')
    },
  })

  const checkInMutation = useMutation({
    mutationFn: () => api.checkInDaycare(booking!.id),
    onSuccess: () => {
      setGateError(null)
      queryClient.invalidateQueries({ queryKey: ['booking', bookingId] })
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      toast.success('Daycare check-in complete', 'Vaccination requirements passed.')
    },
    onError: (err) => {
      if (err instanceof ApiError) setGateError(err)
      toast.error('Check-in blocked', err instanceof ApiError ? err.message : 'Error')
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: () => api.checkOutDaycare(booking!.id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['booking', bookingId] })
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      toast.success(
        'Daycare check-out complete',
        `Invoice ${res.invoice.invoice_number} created (${formatPaise(res.invoice.total_paise)}).`,
      )
    },
    onError: (err) => {
      toast.error('Check-out failed', err instanceof ApiError ? err.message : 'Error')
    },
  })

  if (bookingQuery.isLoading) return <LoadingSkeleton rows={4} />
  if (bookingQuery.isError || !booking) {
    return (
      <Alert tone="danger" title="Booking unavailable">
        Could not load this booking or you do not have access to it.
      </Alert>
    )
  }

  const pet = petQuery.data
  const vaccinations = vaxQuery.data ?? []
  const isDaycare = booking.booking_type !== 'APPOINTMENT'

  return (
    <div>
      <Link
        to="/staff/schedule"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5C52] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Schedule
      </Link>

      <PageHeader
        title={`${booking.pet.name} — ${booking.service.name}`}
        subtitle={`${booking.location.name} · ${formatTimeRange(booking.starts_at, booking.ends_at)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={booking.service.category} />
            <BookingStatusBadge status={booking.status} />
          </div>
        }
      />

      {gateError && (
        <div className="mb-6">
          <Alert tone="danger" title={`Blocked by Vaccination Gate (${gateError.code})`}>
            <p>{gateError.message}</p>
            {gateError.details.length > 0 && (
              <ul className="mt-1.5 list-disc pl-5 text-xs">
                {gateError.details.map((d, idx) => (
                  <li key={idx}>
                    <strong>{d.field}</strong>: {d.issue.replace(/_/g, ' ')}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Booking & Actions */}
        <div className="lg:col-span-7 space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F5C52]">
              Workflow Controls
            </h2>

            <div className="flex flex-wrap gap-2">
              {booking.status === 'REQUESTED' && (
                <>
                  <Button
                    loading={statusMutation.isPending}
                    onClick={() => statusMutation.mutate('CONFIRMED')}
                  >
                    <Check className="h-4 w-4" />
                    Confirm Booking
                  </Button>
                  <Button
                    variant="danger"
                    loading={statusMutation.isPending}
                    onClick={() => statusMutation.mutate('REJECTED')}
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </Button>
                </>
              )}

              {booking.status === 'CONFIRMED' && isDaycare && (
                <Button
                  variant="accent"
                  loading={checkInMutation.isPending}
                  onClick={() => checkInMutation.mutate()}
                >
                  <LogIn className="h-4 w-4" />
                  Run Vaccination Gate & Check In
                </Button>
              )}

              {booking.status === 'CONFIRMED' && !isDaycare && (
                <Button
                  loading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate('IN_PROGRESS')}
                >
                  <Play className="h-4 w-4" />
                  Start Service
                </Button>
              )}

              {booking.status === 'IN_PROGRESS' && isDaycare && (
                <Button
                  variant="accent"
                  loading={checkOutMutation.isPending}
                  onClick={() => checkOutMutation.mutate()}
                >
                  <LogOut className="h-4 w-4" />
                  Daycare Check-Out & Bill
                </Button>
              )}

              {booking.status === 'IN_PROGRESS' && !isDaycare && (
                <Button
                  loading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate('COMPLETED')}
                >
                  <Check className="h-4 w-4" />
                  Complete & Generate Invoice
                </Button>
              )}

              {booking.status === 'CONFIRMED' && (
                <Button
                  variant="outline"
                  loading={statusMutation.isPending}
                  onClick={() => statusMutation.mutate('NO_SHOW')}
                >
                  Mark No-Show
                </Button>
              )}

              {['REQUESTED', 'CONFIRMED'].includes(booking.status) && (
                <Button variant="outline" onClick={() => setRescheduleOpen(true)}>
                  <CalendarClock className="h-4 w-4" />
                  Reschedule
                </Button>
              )}

              {booking.status === 'COMPLETED' && (
                <Link to="/staff/invoices">
                  <Button variant="secondary">View Operational Invoice →</Button>
                </Link>
              )}
            </div>

            <div className="grid gap-3 border-t border-[#EFE9E0] pt-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#7D7469]">Service & Variant</p>
                <p className="font-semibold text-[#1E1B18]">
                  {booking.service.name}
                  {booking.variant ? ` · ${booking.variant.name}` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7D7469]">Price Snapshot</p>
                <p className="font-bold tabular-nums text-[#0F5C52]">
                  {formatPaise(
                    booking.base_price_snapshot_paise + booking.variant_price_snapshot_paise,
                  )}
                </p>
              </div>
              {booking.checked_in_at && (
                <div>
                  <p className="text-xs text-[#7D7469]">Actual Check-In</p>
                  <p className="font-semibold text-[#1E1B18]">
                    {formatDateTime(booking.checked_in_at)}
                  </p>
                </div>
              )}
              {booking.checked_out_at && (
                <div>
                  <p className="text-xs text-[#7D7469]">Actual Check-Out</p>
                  <p className="font-semibold text-[#1E1B18]">
                    {formatDateTime(booking.checked_out_at)}
                  </p>
                </div>
              )}
            </div>

            {booking.special_instructions && (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#EFE9E0] p-3.5 text-xs text-[#544C43]">
                <strong className="block text-[#1E1B18] mb-1">Special Instructions</strong>
                {booking.special_instructions}
              </div>
            )}
          </Card>

          {/* Pet Care & Medical Record */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F5C52]">
              Pet Care & Medical Profile
            </h2>
            {petQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : pet ? (
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-lg font-bold text-[#1E1B18]">{pet.name}</p>
                    <p className="text-xs text-[#615950]">
                      {pet.species} · {pet.breed || 'Unspecified breed'} ·{' '}
                      {calculateAgeLabel(pet.date_of_birth)}
                      {pet.weight_kg !== null ? ` · ${pet.weight_kg} kg` : ''}
                    </p>
                  </div>
                </div>

                {pet.allergies && (
                  <Alert tone="warning" title="Allergy Alert">
                    {pet.allergies}
                  </Alert>
                )}

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-3">
                    <span className="font-semibold text-[#615950]">Medical Conditions</span>
                    <p className="mt-1 text-[#1E1B18]">
                      {pet.medical_conditions || 'None noted'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-3">
                    <span className="font-semibold text-[#615950]">Handling & Care Notes</span>
                    <p className="mt-1 text-[#1E1B18]">{pet.notes || 'None noted'}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-[#615950]">
                <p className="text-base font-bold text-[#1E1B18]">{booking.pet.name}</p>
                <p>
                  Extended medical profile is owner/admin-scoped on the API; vaccination compliance
                  records remain accessible on the right.
                </p>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Vaccination Compliance */}
        <div className="lg:col-span-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#0F5C52]" />
                <h2 className="text-base font-bold text-[#1E1B18]">Vaccinations</h2>
              </div>
              <Button size="sm" onClick={() => setVaxModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Record Dose
              </Button>
            </div>

            {vaxQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : vaccinations.length === 0 ? (
              <Alert tone="warning" title="No Vaccination Records">
                {booking.pet.name} has no recorded vaccinations on file.
              </Alert>
            ) : (
              <div className="space-y-2.5">
                {vaccinations.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1E1B18]">{v.vaccination_name}</span>
                      <VaccinationStatusBadge status={v.status} />
                    </div>
                    <p className="mt-1 text-[#615950]">
                      Given: {formatDate(v.administered_on)} · Next due:{' '}
                      <strong>{formatDate(v.next_due_on)}</strong>
                    </p>
                    {v.veterinarian_notes && (
                      <p className="mt-1 text-[11px] text-[#7D7469]">{v.veterinarian_notes}</p>
                    )}
                    {v.status === 'OVERDUE' && (
                      <p className="mt-1.5 inline-flex items-center gap-1 font-semibold text-rose-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Overdue — blocks daycare check-in if mandatory
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <RescheduleModal
        booking={rescheduleOpen ? booking : null}
        onClose={() => setRescheduleOpen(false)}
      />

      <VaccinationModal
        open={vaxModalOpen}
        onClose={() => setVaxModalOpen(false)}
        petId={booking.pet.id}
        petName={booking.pet.name}
      />
    </div>
  )
}
