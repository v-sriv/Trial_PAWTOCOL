import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, CalendarPlus, PawPrint, Receipt } from 'lucide-react'
import { api } from '../../api/client'
import { Button, Card, EmptyState, LoadingSkeleton, PageHeader } from '../../components/ui'
import { BookingStatusBadge, CategoryBadge, InvoiceStatusBadge } from '../../components/ui/StatusBadges'
import { useAuth } from '../../features/auth/AuthContext'
import { calculateAgeLabel, formatPaise, formatTimeRange } from '../../lib/format'

export function CustomerDashboardPage() {
  const { user } = useAuth()

  const petsQuery = useQuery({
    queryKey: ['pets'],
    queryFn: () => api.listPets({ page_size: 20 }),
  })
  const bookingsQuery = useQuery({
    queryKey: ['bookings', { scope: 'customer-overview' }],
    queryFn: () => api.listBookings({ page_size: 6 }),
  })
  const invoicesQuery = useQuery({
    queryKey: ['invoices', { scope: 'customer-overview' }],
    queryFn: () => api.listInvoices({ page_size: 10 }),
  })

  const pets = petsQuery.data?.items ?? []
  const bookings = bookingsQuery.data?.items ?? []
  const invoices = invoicesQuery.data?.items ?? []
  const upcomingCount = bookings.filter((b) =>
    ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status),
  ).length
  const totalOutstanding = invoices.reduce((sum, inv) => sum + inv.outstanding_paise, 0)

  return (
    <div>
      <PageHeader
        title={`Hello, ${user?.full_name.split(' ')[0] ?? 'Pet Parent'}`}
        subtitle="Manage your pets, upcoming appointments, vaccination records, and invoices."
        action={
          <Link to="/customer/book">
            <Button>
              <CalendarPlus className="h-4 w-4" />
              Book a Service
            </Button>
          </Link>
        }
      />

      {/* Quick KPI Strip */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              My Pets
            </span>
            <PawPrint className="h-4 w-4 text-[#0F5C52]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">{pets.length}</p>
          <Link
            to="/customer/pets"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C52] hover:underline"
          >
            View profiles & vaccines <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Active Bookings
            </span>
            <CalendarDays className="h-4 w-4 text-[#D96B38]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">{upcomingCount}</p>
          <Link
            to="/customer/bookings"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C52] hover:underline"
          >
            Track schedule <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#7D7469]">
              Outstanding Balance
            </span>
            <Receipt className="h-4 w-4 text-[#0F5C52]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#1E1B18]">
            {formatPaise(totalOutstanding)}
          </p>
          <Link
            to="/customer/billing"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C52] hover:underline"
          >
            Review invoices <ArrowRight className="h-3 w-3" />
          </Link>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Bookings */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1E1B18]">Recent & Upcoming Bookings</h2>
            <Link to="/customer/bookings" className="text-xs font-semibold text-[#0F5C52] hover:underline">
              View all
            </Link>
          </div>

          {bookingsQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : bookings.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="No bookings yet"
              description="Schedule grooming, supervised daycare, or a wellness visit for your pet."
              action={
                <Link to="/customer/book">
                  <Button size="sm">Book First Service</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {bookings.slice(0, 4).map((b) => (
                <Card key={b.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#1E1B18]">{b.service.name}</span>
                        <CategoryBadge category={b.service.category} />
                      </div>
                      <p className="text-xs text-[#615950]">
                        For <strong className="text-[#1E1B18]">{b.pet.name}</strong>
                        {b.variant ? ` · ${b.variant.name}` : ''} · {b.location.name}
                      </p>
                      <p className="text-xs font-medium text-[#5C564F]">
                        {formatTimeRange(b.starts_at, b.ends_at)}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <BookingStatusBadge status={b.status} />
                      <p className="text-xs font-bold tabular-nums text-[#1E1B18]">
                        {formatPaise(b.base_price_snapshot_paise + b.variant_price_snapshot_paise)}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* My Pets & Invoices Sidebar */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1E1B18]">My Pets</h2>
              <Link to="/customer/pets" className="text-xs font-semibold text-[#0F5C52] hover:underline">
                Manage
              </Link>
            </div>

            {petsQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : pets.length === 0 ? (
              <EmptyState
                icon={<PawPrint className="h-5 w-5" />}
                title="No pets added yet"
                description="Add a pet profile before booking your first service."
                action={
                  <Link to="/customer/pets">
                    <Button size="sm">Add Pet</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {pets.map((pet) => (
                  <Card key={pet.id} className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#1E1B18]">{pet.name}</p>
                        <p className="text-xs text-[#615950]">
                          {pet.breed || pet.species} · {calculateAgeLabel(pet.date_of_birth)}
                          {pet.weight_kg ? ` · ${pet.weight_kg} kg` : ''}
                        </p>
                      </div>
                      <Link to={`/customer/book?petId=${pet.id}`}>
                        <Button size="sm" variant="secondary">
                          Book
                        </Button>
                      </Link>
                    </div>
                    {pet.allergies && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                        Allergies: {pet.allergies}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1E1B18]">Latest Invoices</h2>
              <Link
                to="/customer/billing"
                className="text-xs font-semibold text-[#0F5C52] hover:underline"
              >
                View all
              </Link>
            </div>
            {invoices.length === 0 ? (
              <Card className="p-4 text-xs text-[#7D7469]">
                Invoices appear automatically once a service booking is completed.
              </Card>
            ) : (
              <div className="space-y-2">
                {invoices.slice(0, 3).map((inv) => (
                  <Card key={inv.id} className="flex items-center justify-between p-3.5">
                    <div>
                      <p className="text-sm font-bold text-[#1E1B18]">{inv.invoice_number}</p>
                      <p className="text-xs text-[#615950]">
                        Total {formatPaise(inv.total_paise)}
                      </p>
                    </div>
                    <InvoiceStatusBadge status={inv.status} />
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
