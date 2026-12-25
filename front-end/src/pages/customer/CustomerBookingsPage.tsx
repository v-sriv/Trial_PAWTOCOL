import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, CalendarPlus, MapPin, User } from 'lucide-react'
import { api } from '../../api/client'
import type { BookingStatus, ServiceCategory } from '../../api/types'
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
import { formatPaise, formatTimeRange } from '../../lib/format'

export function CustomerBookingsPage() {
  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [category, setCategory] = useState<ServiceCategory | ''>('')
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: ['bookings', { role: 'customer', status, category, page }],
    queryFn: () =>
      api.listBookings({
        status: status || undefined,
        category: category || undefined,
        page,
        page_size: 10,
      }),
  })

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="My Bookings"
        subtitle="Track requested, confirmed, in-progress, and completed appointments for your pets."
        action={
          <Link to="/customer/book">
            <Button>
              <CalendarPlus className="h-4 w-4" />
              New Booking
            </Button>
          </Link>
        }
      />

      {/* Filters */}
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
      ) : query.isError ? (
        <Alert tone="danger" title="Could not load bookings">
          Please try refreshing the page.
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No matching bookings"
          description="Try clearing your filters or book a new appointment for your pet."
          action={
            <Link to="/customer/book">
              <Button size="sm">Book a Service</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#1E1B18]">{b.service.name}</h3>
                    <CategoryBadge category={b.service.category} />
                    <BookingStatusBadge status={b.status} />
                  </div>
                  <p className="text-sm text-[#5C564F]">
                    Pet: <strong className="text-[#1E1B18]">{b.pet.name}</strong>
                    {b.variant ? ` · Variant: ${b.variant.name}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#615950]">
                    <span>{formatTimeRange(b.starts_at, b.ends_at)}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#0F5C52]" />
                      {b.location.name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-[#0F5C52]" />
                      {b.staff ? b.staff.full_name : 'Pending staff assignment'}
                    </span>
                  </div>
                  {b.special_instructions && (
                    <p className="pt-1 text-xs italic text-[#7D7469]">
                      “{b.special_instructions}”
                    </p>
                  )}
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E857B]">
                    Price Snapshot
                  </p>
                  <p className="text-lg font-extrabold tabular-nums text-[#0F5C52]">
                    {formatPaise(b.base_price_snapshot_paise + b.variant_price_snapshot_paise)}
                  </p>
                  {b.status === 'COMPLETED' && (
                    <Link
                      to="/customer/billing"
                      className="mt-1 inline-block text-xs font-semibold text-[#0F5C52] hover:underline"
                    >
                      View Invoice →
                    </Link>
                  )}
                </div>
              </div>
            </Card>
          ))}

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
    </div>
  )
}
