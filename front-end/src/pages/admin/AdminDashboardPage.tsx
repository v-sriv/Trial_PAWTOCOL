import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarCheck2,
  IndianRupee,
  PawPrint,
  Receipt,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react'
import { api } from '../../api/client'
import type { ServiceCategory } from '../../api/types'
import {
  Alert,
  Button,
  Card,
  FormField,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
} from '../../components/ui'
import { formatDuration, formatPaise } from '../../lib/format'

export function AdminDashboardPage() {
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [locationId, setLocationId] = useState('')

  const filters = {
    from: fromDate || undefined,
    to: toDate || undefined,
    category: category || undefined,
    location_id: locationId || undefined,
  }

  const locationsQuery = useQuery({
    queryKey: ['locations', { includeInactive: true }],
    queryFn: () => api.listLocations(true),
  })
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', filters],
    queryFn: () => api.getDashboardSummary(filters),
  })
  const utilisationQuery = useQuery({
    queryKey: ['dashboard', 'staff-utilisation', filters],
    queryFn: () => api.getStaffUtilisation(filters),
  })

  const summary = summaryQuery.data
  const utilisation = utilisationQuery.data?.items ?? []
  const maxMinutes = Math.max(60, ...utilisation.map((u) => u.booked_minutes))

  const hasFilters = Boolean(fromDate || toDate || category || locationId)

  return (
    <div>
      <PageHeader
        title="Operations Dashboard"
        subtitle="Live operational metrics, recorded revenue, outstanding balances, and staff utilisation."
        action={
          <Link to="/admin/bookings">
            <Button>
              Manage Bookings
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <FormField label="From Date">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </FormField>
          <FormField label="To Date">
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </FormField>
          <FormField label="Category">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as ServiceCategory | '')}
            >
              <option value="">All Categories</option>
              <option value="GROOMING">Grooming</option>
              <option value="DAYCARE">Daycare</option>
              <option value="WELLNESS">Wellness</option>
            </Select>
          </FormField>
          <FormField label="Location">
            <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">All Locations</option>
              {locationsQuery.data?.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </Select>
          </FormField>
          <div>
            {hasFilters && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setFromDate('')
                  setToDate('')
                  setCategory('')
                  setLocationId('')
                }}
              >
                Reset Filters
              </Button>
            )}
          </div>
        </div>
      </Card>

      {summaryQuery.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : summaryQuery.isError || !summary ? (
        <Alert tone="danger" title="Could not load dashboard metrics">
          Please try again.
        </Alert>
      ) : (
        <>
          {/* Financial & High-Priority KPIs */}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5 border-[#C5E3DE] bg-gradient-to-br from-white to-[#F2FAF8]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0F5C52]">
                  Recorded Revenue
                </span>
                <IndianRupee className="h-4 w-4 text-[#0F5C52]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F5C52]">
                {formatPaise(summary.revenue_paise)}
              </p>
              <p className="mt-1 text-[11px] text-[#615950]">Payments received in period</p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7D7469]">
                  Outstanding Balance
                </span>
                <Receipt className="h-4 w-4 text-[#D96B38]" />
              </div>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#1E1B18]">
                {formatPaise(summary.outstanding_paise)}
              </p>
              <Link
                to="/admin/invoices"
                className="mt-1 inline-block text-[11px] font-semibold text-[#0F5C52] hover:underline"
              >
                Collect payments →
              </Link>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7D7469]">
                  Today’s Bookings
                </span>
                <CalendarCheck2 className="h-4 w-4 text-sky-700" />
              </div>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#1E1B18]">
                {summary.todays_bookings}
              </p>
              <Link
                to="/admin/bookings"
                className="mt-1 inline-block text-[11px] font-semibold text-[#0F5C52] hover:underline"
              >
                Inspect schedule →
              </Link>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7D7469]">
                  Vaccinations Due
                </span>
                <ShieldAlert className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold tabular-nums text-rose-700">
                {summary.vaccinations_due}
              </p>
              <Link
                to="/admin/vaccinations"
                className="mt-1 inline-block text-[11px] font-semibold text-[#0F5C52] hover:underline"
              >
                Review compliance →
              </Link>
            </Card>
          </div>

          {/* Secondary Entity Counters */}
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-semibold text-[#7D7469]">Registered Customers</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#1E1B18]">
                  {summary.registered_customers}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EDE6] text-[#0F5C52]">
                <Users className="h-5 w-5" />
              </div>
            </Card>

            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-semibold text-[#7D7469]">Registered Pets</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#1E1B18]">
                  {summary.registered_pets}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF0E9] text-[#D96B38]">
                <PawPrint className="h-5 w-5" />
              </div>
            </Card>

            <Card className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs font-semibold text-[#7D7469]">Active Memberships</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[#1E1B18]">
                  {summary.active_memberships}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F5C52]">
                <Sparkles className="h-5 w-5" />
              </div>
            </Card>
          </div>

          {/* Staff Utilisation Report */}
          <Card className="p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#1E1B18]">Staff Utilisation Report</h2>
                <p className="text-xs text-[#615950]">
                  Assigned bookings, completion rate, and total booked service duration per staff
                  member.
                </p>
              </div>
              <Link to="/admin/staff" className="text-xs font-semibold text-[#0F5C52] hover:underline">
                Manage staff roster →
              </Link>
            </div>

            {utilisationQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : utilisation.length === 0 ? (
              <p className="text-sm text-[#7D7469]">No staff utilisation data for this filter.</p>
            ) : (
              <div className="space-y-4">
                {utilisation.map((item) => {
                  const pct = Math.min(100, Math.round((item.booked_minutes / maxMinutes) * 100))
                  return (
                    <div
                      key={item.staff_id}
                      className="rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-bold text-[#1E1B18]">{item.staff_name}</span>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#615950]">
                          <span>
                            Assigned:{' '}
                            <strong className="tabular-nums text-[#1E1B18]">
                              {item.assigned_bookings}
                            </strong>
                          </span>
                          <span>
                            Completed:{' '}
                            <strong className="tabular-nums text-emerald-700">
                              {item.completed_bookings}
                            </strong>
                          </span>
                          <span>
                            Booked time:{' '}
                            <strong className="tabular-nums text-[#0F5C52]">
                              {formatDuration(item.booked_minutes)}
                            </strong>
                          </span>
                        </div>
                      </div>
                      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E7E0D6]">
                        <div
                          className="h-full rounded-full bg-[#0F5C52] transition-all duration-300"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
