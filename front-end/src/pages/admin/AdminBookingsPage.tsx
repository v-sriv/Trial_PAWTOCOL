import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarClock,
  Check,
  ClipboardList,
  LogIn,
  LogOut,
  Play,
  UserPlus,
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
import { AssignStaffModal } from '../../features/bookings/AssignStaffModal'
import { RescheduleModal } from '../../features/bookings/RescheduleModal'
import { formatPaise, formatTimeRange } from '../../lib/format'

export function AdminBookingsPage() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [locationId, setLocationId] = useState('')
  const [staffId, setStaffId] = useState('')
  const [page, setPage] = useState(1)

  const [assignTarget, setAssignTarget] = useState<BookingRead | null>(null)
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingRead | null>(null)
  const [gateAlert, setGateAlert] = useState<ApiError | null>(null)

  const locationsQuery = useQuery({
    queryKey: ['locations', { includeInactive: true }],
    queryFn: () => api.listLocations(true),
  })
  const staffQuery = useQuery({
    queryKey: ['staff', { all: true }],
    queryFn: () => api.listStaff({ page_size: 100 }),
  })
  const bookingsQuery = useQuery({
    queryKey: ['bookings', { role: 'admin', status, category, locationId, staffId, page }],
    queryFn: () =>
      api.listBookings({
        status: status || undefined,
        category: category || undefined,
        location_id: locationId || undefined,
        staff_id: staffId || undefined,
        page,
        page_size: 12,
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
        `Booking set to ${updated.status.replace('_', ' ')}`,
        updated.status === 'COMPLETED' ? 'Invoice generated automatically.' : undefined,
      )
    },
    onError: (err) => {
      toast.error('Transition rejected', err instanceof ApiError ? err.message : 'Error')
    },
  })

  const checkInMutation = useMutation({
    mutationFn: (bookingId: string) => api.checkInDaycare(bookingId),
    onSuccess: (updated) => {
      setGateAlert(null)
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      toast.success(`${updated.pet.name} checked in`, 'Mandatory vaccinations verified.')
    },
    onError: (err) => {
      if (err instanceof ApiError) setGateAlert(err)
      toast.error('Check-in blocked', err instanceof ApiError ? err.message : 'Error')
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: (bookingId: string) => api.checkOutDaycare(bookingId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        `${res.booking.pet.name} checked out`,
        `Invoice ${res.invoice.invoice_number} (${formatPaise(res.invoice.total_paise)}).`,
      )
    },
    onError: (err) => {
      toast.error('Check-out failed', err instanceof ApiError ? err.message : 'Error')
    },
  })

  const data = bookingsQuery.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="All Bookings"
        subtitle="Cross-location schedule management, staff assignment, rescheduling, and daycare attendance control."
      />

      {gateAlert && (
        <div className="mb-5">
          <Alert tone="danger" title={`Daycare Check-In Blocked — ${gateAlert.code}`}>
            {gateAlert.message}
          </Alert>
        </div>
      )}

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

          <Select
            value={locationId}
            onChange={(e) => {
              setLocationId(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All Locations</option>
            {locationsQuery.data?.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </Select>

          <Select
            value={staffId}
            onChange={(e) => {
              setStaffId(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All Staff</option>
            {staffQuery.data?.items.map((sp) => (
              <option key={sp.user_id} value={sp.user_id}>
                {sp.full_name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {bookingsQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No bookings match"
          description="Adjust your location, staff, category, or status filters."
        />
      ) : (
        <div className="space-y-3">
          {items.map((b) => {
            const isDaycare = b.service.category === 'DAYCARE'
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#1E1B18]">
                        {b.pet.name} — {b.service.name}
                      </span>
                      <CategoryBadge category={b.service.category} />
                      <BookingStatusBadge status={b.status} />
                    </div>
                    <p className="text-xs text-[#615950]">
                      {b.variant ? `${b.variant.name} · ` : ''}
                      <strong>{b.location.name}</strong> · {formatTimeRange(b.starts_at, b.ends_at)}
                    </p>
                    <p className="text-xs text-[#544C43]">
                      Assigned staff:{' '}
                      <strong className={b.staff ? 'text-[#1E1B18]' : 'text-amber-700'}>
                        {b.staff ? b.staff.full_name : 'Unassigned'}
                      </strong>{' '}
                      · Snapshot:{' '}
                      <strong className="tabular-nums text-[#0F5C52]">
                        {formatPaise(b.base_price_snapshot_paise + b.variant_price_snapshot_paise)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {['REQUESTED', 'CONFIRMED'].includes(b.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setAssignTarget(b)}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {b.staff ? 'Reassign' : 'Assign Staff'}
                      </Button>
                    )}

                    {b.status === 'REQUESTED' && (
                      <>
                        <Button
                          size="sm"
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
                        onClick={() => checkInMutation.mutate(b.id)}
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Check In
                      </Button>
                    )}

                    {b.status === 'CONFIRMED' && !isDaycare && (
                      <Button
                        size="sm"
                        onClick={() =>
                          statusMutation.mutate({ bookingId: b.id, nextStatus: 'IN_PROGRESS' })
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start
                      </Button>
                    )}

                    {b.status === 'IN_PROGRESS' && isDaycare && (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => checkOutMutation.mutate(b.id)}
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Check Out
                      </Button>
                    )}

                    {b.status === 'IN_PROGRESS' && !isDaycare && (
                      <Button
                        size="sm"
                        onClick={() =>
                          statusMutation.mutate({ bookingId: b.id, nextStatus: 'COMPLETED' })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Complete
                      </Button>
                    )}

                    {['REQUESTED', 'CONFIRMED'].includes(b.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRescheduleTarget(b)}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Reschedule
                      </Button>
                    )}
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

      <AssignStaffModal booking={assignTarget} onClose={() => setAssignTarget(null)} />
      <RescheduleModal booking={rescheduleTarget} onClose={() => setRescheduleTarget(null)} />
    </div>
  )
}
