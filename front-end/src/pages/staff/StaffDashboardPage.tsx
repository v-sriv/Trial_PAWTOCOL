import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Receipt,
  ShieldAlert,
} from 'lucide-react'
import { api } from '../../api/client'
import { Button, Card, EmptyState, LoadingSkeleton, PageHeader } from '../../components/ui'
import {
  BookingStatusBadge,
  CategoryBadge,
  VaccinationStatusBadge,
} from '../../components/ui/StatusBadges'
import { useAuth } from '../../features/auth/AuthContext'
import { formatDate, formatTimeRange } from '../../lib/format'

export function StaffDashboardPage() {
  const { user } = useAuth()

  const bookingsQuery = useQuery({
    queryKey: ['bookings', { role: 'staff-overview' }],
    queryFn: () => api.listBookings({ page_size: 20 }),
  })
  const vaxQuery = useQuery({
    queryKey: ['vaccinations', { due: true, scope: 'staff-overview' }],
    queryFn: () => api.listDueVaccinations({ page_size: 5 }),
  })
  const invoicesQuery = useQuery({
    queryKey: ['invoices', { role: 'staff-overview' }],
    queryFn: () => api.listInvoices({ page_size: 20 }),
  })

  const bookings = bookingsQuery.data?.items ?? []
  const dueVax = vaxQuery.data?.items ?? []
  const invoices = invoicesQuery.data?.items ?? []

  const pendingConfirm = bookings.filter((b) => b.status === 'REQUESTED').length
  const activeToday = bookings.filter((b) => ['CONFIRMED', 'IN_PROGRESS'].includes(b.status)).length
  const unpaidInvoices = invoices.filter((i) => i.outstanding_paise > 0).length

  return (
    <div>
      <PageHeader
        title={`Operations Desk — ${user?.full_name.split(' ')[0]}`}
        subtitle="Manage assigned appointments, daycare attendance gates, pet care notes, and operational payments."
        action={
          <Link to="/staff/schedule">
            <Button>
              <CalendarDays className="h-4 w-4" />
              Open Full Schedule
            </Button>
          </Link>
        }
      />

      {/* Metric Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Awaiting Confirm
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">
            {pendingConfirm}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Active Queue
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#0F5C52]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">{activeToday}</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Vaccinations Due
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">
            {vaxQuery.data?.total ?? 0}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Unpaid Invoices
            </span>
            <Receipt className="h-4 w-4 text-[#D96B38]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">
            {unpaidInvoices}
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Assigned Queue */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1E1B18]">Assigned Bookings</h2>
            <Link
              to="/staff/schedule"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C52] hover:underline"
            >
              Manage all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {bookingsQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : bookings.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="No bookings assigned"
              description="You currently have no bookings in your queue."
            />
          ) : (
            <div className="space-y-3">
              {bookings.slice(0, 5).map((b) => (
                <Card key={b.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#1E1B18]">{b.pet.name}</span>
                        <CategoryBadge category={b.service.category} />
                        <BookingStatusBadge status={b.status} />
                      </div>
                      <p className="text-xs text-[#615950]">
                        {b.service.name}
                        {b.variant ? ` (${b.variant.name})` : ''} · {b.location.name}
                      </p>
                      <p className="text-xs font-medium text-[#5C564F]">
                        {formatTimeRange(b.starts_at, b.ends_at)}
                      </p>
                    </div>
                    <Link to={`/staff/bookings/${b.id}`}>
                      <Button size="sm" variant="outline">
                        Open Record
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Vaccination Alerts */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1E1B18]">Due & Overdue Vaccinations</h2>
            <Link
              to="/staff/vaccinations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C52] hover:underline"
            >
              View tracker <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {vaxQuery.isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : dueVax.length === 0 ? (
            <Card className="p-5 text-sm text-[#615950]">
              All tracked pets are up to date on vaccinations.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {dueVax.map((v) => (
                <Card key={v.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#1E1B18]">
                        {v.pet_name || 'Pet'} — {v.vaccination_name}
                      </p>
                      <p className="text-xs text-[#615950]">
                        Due: <strong>{formatDate(v.next_due_on)}</strong>
                      </p>
                    </div>
                    <VaccinationStatusBadge status={v.status} />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
