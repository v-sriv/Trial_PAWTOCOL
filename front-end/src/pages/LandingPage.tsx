import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarCheck2,
  MapPin,
  PawPrint,
  Receipt,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react'
import { api } from '../api/client'
import { DemoBanner } from '../components/DemoBanner'
import { Badge, Button, Card } from '../components/ui'
import { CategoryBadge } from '../components/ui/StatusBadges'
import { getHomePathForRole, useAuth } from '../features/auth/AuthContext'
import { formatDuration, formatPaise } from '../lib/format'

export function LandingPage() {
  const { user, isAuthenticated } = useAuth()
  const servicesQuery = useQuery({
    queryKey: ['public-services'],
    queryFn: () => api.listServices({ page_size: 6 }),
  })
  const locationsQuery = useQuery({
    queryKey: ['public-locations'],
    queryFn: () => api.listLocations(),
  })

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <DemoBanner />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E7E0D6]/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F5C52] text-white">
              <PawPrint className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-[#1E1B18]">
                PAWTOCOL
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <Link to={getHomePathForRole(user.role)}>
                <Button size="sm">
                  Go to {user.role.toLowerCase()} portal
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E7E0D6] bg-gradient-to-b from-[#FAF8F5] to-[#F3EEE6]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              <Badge tone="brand">
                <Sparkles className="h-3 w-3" />
                Multi-Location Pet-Care Operations
              </Badge>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#1E1B18] sm:text-5xl">
                Modern grooming, daycare & wellness — run with clinical precision.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#5C564F]">
                Book appointments in seconds, track vaccination compliance before daycare entry,
                coordinate care staff without slot overlaps, and manage transparent paise-exact
                invoices from one unified workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to={isAuthenticated && user ? getHomePathForRole(user.role) : '/register'}>
                  <Button size="lg">
                    {isAuthenticated ? 'Open Workspace' : 'Create Pet Parent Account'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" size="lg">
                    Sign In with Demo Roles
                  </Button>
                </Link>
              </div>

              {locationsQuery.data && locationsQuery.data.length > 0 && (
                <div className="flex flex-wrap items-center gap-4 pt-3 text-xs text-[#615950]">
                  <span className="font-semibold uppercase tracking-wider text-[#8E857B]">
                    Active Centers:
                  </span>
                  {locationsQuery.data.map((loc) => (
                    <span key={loc.id} className="inline-flex items-center gap-1 font-medium text-[#1E1B18]">
                      <MapPin className="h-3.5 w-3.5 text-[#0F5C52]" />
                      {loc.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Right Visual Feature Stack */}
            <div className="lg:col-span-5 space-y-3.5">
              <Card className="p-5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF0E9] text-[#D96B38]">
                    <Scissors className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1E1B18]">Breed-Aware Grooming</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#615950]">
                      Dynamic variants adjust pricing and chair duration automatically with zero
                      double-booking.
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F5C52]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1E1B18]">Vaccination-Gated Daycare</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#615950]">
                      Mandatory Rabies & DHPP verification protects every dog at check-in, with
                      automated late-pickup billing.
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#1E1B18]">Three Role-Tailored Portals</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#615950]">
                      Dedicated workflows for Pet Parents, Care Staff, and Operations Admins with
                      strict ownership boundaries.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Services Preview */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#0F5C52]">
              Active Service Catalogue
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#1E1B18]">
              Transparent care packages & variants
            </h2>
          </div>
          <Link to="/login" className="text-sm font-semibold text-[#0F5C52] hover:underline">
            Sign in to book a slot →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-2">
          {servicesQuery.data?.items.map((svc) => (
            <Card key={svc.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <CategoryBadge category={svc.category} />
                  <span className="tabular-nums text-base font-extrabold text-[#0F5C52]">
                    {formatPaise(svc.base_price_paise)}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-[#1E1B18]">{svc.name}</h3>
                {svc.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-[#615950]">{svc.description}</p>
                )}
              </div>

              <div className="mt-4 space-y-2.5 border-t border-[#EFE9E0] pt-3.5 text-xs text-[#615950]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Base duration: {formatDuration(svc.duration_minutes)}</span>
                  <span>
                    {svc.locations.map((l) => l.name).join(' · ')}
                  </span>
                </div>
                {svc.variants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {svc.variants.map((v) => (
                      <span
                        key={v.id}
                        className="rounded-lg bg-[#FAF8F5] border border-[#E7E0D6] px-2 py-0.5 text-[11px] font-medium text-[#3F3A34]"
                      >
                        {v.name}
                        {v.additional_price_paise > 0
                          ? ` (+${formatPaise(v.additional_price_paise)})`
                          : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Workflow Strip */}
      <section className="border-t border-[#E7E0D6] bg-white py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="flex gap-3">
              <CalendarCheck2 className="h-5 w-5 shrink-0 text-[#0F5C52] mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-[#1E1B18]">1. Book in Seconds</h4>
                <p className="mt-1 text-xs text-[#615950]">
                  Pick your pet, center, variant and preferred slot with server-validated availability.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F5C52] mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-[#1E1B18]">2. Safe Care Execution</h4>
                <p className="mt-1 text-xs text-[#615950]">
                  Staff confirm, verify vaccination readiness for daycare, and log medical care notes.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Receipt className="h-5 w-5 shrink-0 text-[#0F5C52] mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-[#1E1B18]">3. Accurate Billing</h4>
                <p className="mt-1 text-xs text-[#615950]">
                  Idempotent invoices generate on completion with UPI, Card, Cash & partial payment support.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
