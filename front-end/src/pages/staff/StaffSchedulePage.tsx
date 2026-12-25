import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarClock,
  CalendarDays,
  Check,
  LogIn,
  LogOut,
  Play,
  ShieldAlert,
  X,
} from 'lucide-react'
import { api } from '../../api/client'
import {
  ApiError,
  type BookingRead,
  type BookingStatus,
  type ServiceCategory,
} from '../../api/types'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Select,
} from '../../components/ui'
import { BookingStatusBadge, CategoryBadge } from '../../components/ui/StatusBadges'
import { useToast } from '../../components/ui/ToastProvider'
import { RescheduleModal } from '../../features/bookings/RescheduleModal'
import { formatDateTime, formatPaise, formatTimeRange } from '../../lib/format'

export function StaffSchedulePage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [page, setPage] = useState(1)
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRead | null>(null)
  const [gateAlert, setGateAlert] = useState<{ petName: string; err: ApiError } | null>(null)

  const query = useQuery({
    queryKey: ['bookings', { role: 'staff', status, category, page }],
    queryFn: () =>
      api.listBookings({
        status: status || undefined,
        category: category || undefined,
        page,
        page_size: 10,
      }),
  })

  const statusMutation = useMutation({
    mutationFn: ({ bookingId, nextStatus }: { bookingId: string; nextStatus: BookingStatus }) =>
      api.updateBookingStatus(bookingId, { status: nextStatus }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        `Status updated to ${updated.status.replace('_', ' ')}`,
        updated.status === 'COMPLETED'
          ? 'Invoice has been automatically generated for this booking.'
          : `${updated.pet.name} · ${updated.service.name}`,
      )
    },
    onError: (err) => {
      toast.error('Status update failed', err instanceof ApiError ? err.message : 'Unexpected error')
    },
  })

  const checkInMutation = useMutation({
    mutationFn: ({ booking }: { booking: BookingRead }) => api.checkInDaycare(booking.id),
    onSuccess: (updated) => {
      setGateAlert(null)
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      toast.success(
        `${updated.pet.name} checked in to Daycare`,
        'Vaccination compliance verified. Booking is now IN PROGRESS.',
      )
    },
    onError: (err, variables) => {
      if (err instanceof ApiError && err.code === 'VACCINATION_REQUIREMENT_NOT_MET') {
        setGateAlert({ petName: variables.booking.pet.name, err })
      }
      toast.error(
        'Daycare check-in blocked',
        err instanceof ApiError ? err.message : 'Unable to check in.',
      )
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: (bookingId: string) => api.checkOutDaycare(bookingId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        `${res.booking.pet.name} checked out & completed`,
        res.extra_charge_paise > 0
          ? `Invoice ${res.invoice.invoice_number} includes ${formatPaise(res.extra_charge_paise)} late-stay charge.`
          : `Invoice ${res.invoice.invoice_number} generated (${formatPaise(res.invoice.total_paise)}).`,
      )
    },
    onError: (err) => {
      toast.error('Check-out failed', err instanceof ApiError ? err.message : 'Unexpected error')
    },
  })

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="My Assigned Schedule"
        subtitle="Confirm requests, start and complete appointments, reschedule slots, and run daycare check-in/check-out."
      />

      {gateAlert && (
        <div className="mb-5">
          <Alert tone="danger" title={`Daycare Check-In Blocked — ${gateAlert.err.code}`}>
            <p>{gateAlert.err.message}</p>
            {gateAlert.err.details.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-xs">
                {gateAlert.err.details.map((d, i) => (
                  <li key={i}>
                    <strong>{d.field}</strong>: {d.issue.replace(/_/g, ' ')}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2">
              <Link
                to="/staff/vaccinations"
                className="inline-flex items-center gap-1 text-xs font-bold underline"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Go to Vaccinations Tracker to record booster
              </Link>
            </div>
          </Alert>
        </div>
      )}

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as BookingStatus | '')
              setPage(1)
            }}
          >
            <option value="">All Statuses</option>
            <option value="REQUESTED">Requested</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REJECTED">Rejected</option>
            <option value="NO_SHOW">No Show</option>
          </Select>

          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as ServiceCategory | '')
              setPage(1)
            }}
          >
            <option value="">All Categories</option>
            <option value="GROOMING">Grooming</option>
            <option value="DAYCARE">Daycare</option>
            <option value="WELLNESS">Wellness</option>
          </Select>

          {(status || category) && (
            <Button
              variant="ghost"
              onClick={() => {
                setStatus('')
                setCategory('')
                setPage(1)
              }}
            >
              Clear Filters
            </Button>
          )}
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No assigned bookings match"
          description="Try clearing your status or category filters."
        />
      ) : (
        <div className="space-y-3.5">
          {items.map((b) => {
            const isDaycare = b.booking_type !== 'APPOINTMENT'
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/staff/bookings/${b.id}`}
                        className="text-base font-bold text-[#1E1B18] hover:text-[#0F5C52] hover:underline"
                      >
                        {b.pet.name} — {b.service.name}
                      </Link>
                      <CategoryBadge category={b.service.category} />
                      <BookingStatusBadge status={b.status} />
                    </div>
                    <p className="text-xs text-[#615950]">
                      {b.variant ? `${b.variant.name} · ` : ''}
                      {b.location.name} · {formatTimeRange(b.starts_at, b.ends_at)}
                    </p>
                    {b.checked_in_at && (
                      <p className="text-xs font-medium text-[#0F5C52]">
                        Checked in: {formatDateTime(b.checked_in_at)}
                        {b.checked_out_at ? ` · Checked out: ${formatDateTime(b.checked_out_at)}` : ''}
                      </p>
                    )}
                    {b.special_instructions && (
                      <p className="text-xs italic text-[#7D7469]">“{b.special_instructions}”</p>
                    )}
                  </div>

                  {/* Role-appropriate workflow actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {b.status === 'REQUESTED' && (
                      <>
                        <Button
                          size="sm"
                          loading={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ bookingId: b.id, nextStatus: 'CONFIRMED' })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          loading={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ bookingId: b.id, nextStatus: 'REJECTED' })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </>
                    )}

                    {b.status === 'CONFIRMED' && isDaycare && (
                      <Button
                        size="sm"
                        variant="accent"
                        loading={checkInMutation.isPending}
                        onClick={() => checkInMutation.mutate({ booking: b })}
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Daycare Check-In
                      </Button>
                    )}

                    {b.status === 'CONFIRMED' && !isDaycare && (
                      <Button
                        size="sm"
                        loading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({ bookingId: b.id, nextStatus: 'IN_PROGRESS' })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start Service
                      </Button>
                    )}

                    {b.status === 'IN_PROGRESS' && isDaycare && (
                      <Button
                        size="sm"
                        variant="accent"
                        loading={checkOutMutation.isPending}
                        onClick={() => checkOutMutation.mutate(b.id)}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Daycare Check-Out
                      </Button>
                    )}

                    {b.status === 'IN_PROGRESS' && !isDaycare && (
                      <Button
                        size="sm"
                        loading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({ bookingId: b.id, nextStatus: 'COMPLETED' })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark Completed
                      </Button>
                    )}

                    {['REQUESTED', 'CONFIRMED'].includes(b.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRescheduleTarget(b)}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Reschedule
                      </Button>
                    )}

                    <Link to={`/staff/bookings/${b.id}`}>
                      <Button size="sm" variant="ghost">
                        Pet & Details →
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            )
          })}

          {data && (
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              onPageChange={setPage}
            />
          )}
        </div>
      )}

      <RescheduleModal booking={rescheduleTarget} onClose={() => setRescheduleTarget(null)} />
    </div>
  )
}
