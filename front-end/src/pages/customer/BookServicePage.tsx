import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck2, Clock, Info, MapPin, PawPrint, ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'
import { ApiError, type BookingType, type ServiceCategory } from '../../api/types'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  FormField,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../components/ui'
import { CategoryBadge } from '../../components/ui/StatusBadges'
import { useToast } from '../../components/ui/ToastProvider'
import { formatDuration, formatPaise, localDateTimeToUtcIso, toLocalDateTimeInputValue } from '../../lib/format'

function getDefaultSlotValue(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(10, 0, 0, 0)
  return toLocalDateTimeInputValue(d.toISOString())
}

export function BookServicePage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [locationId, setLocationId] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | ''>('')
  const [serviceId, setServiceId] = useState('')
  const [variantId, setVariantId] = useState('')
  const [petId, setPetId] = useState(searchParams.get('petId') ?? '')
  const [bookingType, setBookingType] = useState<BookingType>('APPOINTMENT')
  const [startsAtLocal, setStartsAtLocal] = useState(getDefaultSlotValue)
  const [specialInstructions, setSpecialInstructions] = useState('')
  const [promotionCode, setPromotionCode] = useState('')

  const petsQuery = useQuery({
    queryKey: ['pets'],
    queryFn: () => api.listPets({ page_size: 50 }),
  })
  const locationsQuery = useQuery({
    queryKey: ['locations'],
    queryFn: () => api.listLocations(),
  })
  const servicesQuery = useQuery({
    queryKey: ['services', { location_id: locationId || undefined, category: categoryFilter || undefined }],
    queryFn: () =>
      api.listServices({
        location_id: locationId || undefined,
        category: categoryFilter || undefined,
        page_size: 50,
      }),
  })

  const pets = petsQuery.data?.items ?? []
  const locations = locationsQuery.data ?? []
  const services = servicesQuery.data?.items ?? []

  // Auto-select first location and pet once loaded
  useEffect(() => {
    if (!locationId && locations.length > 0) setLocationId(locations[0].id)
  }, [locations, locationId])

  useEffect(() => {
    if (!petId && pets.length > 0) setPetId(pets[0].id)
  }, [pets, petId])

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  )

  // Reset variant and sync bookingType whenever selected service changes
  useEffect(() => {
    if (!selectedService) {
      setVariantId('')
      return
    }
    const activeVariants = selectedService.variants.filter((v) => v.is_active !== false)
    if (activeVariants.length > 0 && !activeVariants.some((v) => v.id === variantId)) {
      setVariantId(activeVariants[0].id)
    } else if (activeVariants.length === 0) {
      setVariantId('')
    }

    if (selectedService.category === 'DAYCARE') {
      setBookingType('DAYCARE_HALF_DAY')
    } else {
      setBookingType('APPOINTMENT')
    }
  }, [selectedService, variantId])

  const selectedVariant = useMemo(
    () => selectedService?.variants.find((v) => v.id === variantId) ?? null,
    [selectedService, variantId],
  )

  // Display-only estimate (per AGENT.md: server response is authoritative for final price & end time)
  const estimatedPaise = selectedService
    ? selectedService.base_price_paise + (selectedVariant?.additional_price_paise ?? 0)
    : 0
  const estimatedMinutes = selectedService
    ? Math.max(15, selectedService.duration_minutes + (selectedVariant?.duration_delta_minutes ?? 0))
    : 0

  const createMutation = useMutation({
    mutationFn: () =>
      api.createBooking({
        pet_id: petId,
        service_id: serviceId,
        variant_id: variantId || null,
        location_id: locationId,
        starts_at: localDateTimeToUtcIso(startsAtLocal),
        booking_type: bookingType,
        special_instructions: specialInstructions || null,
        promotion_code: promotionCode.trim() || null,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] })
      toast.success(
        'Booking requested!',
        `${created.pet.name} is booked for ${created.service.name} at ${created.location.name}.`,
      )
      navigate('/customer/bookings')
    },
    onError: (err) => {
      toast.error(
        'Could not create booking',
        err instanceof ApiError ? err.message : 'Please review your selected slot.',
      )
    },
  })

  if (petsQuery.isLoading || locationsQuery.isLoading) {
    return <LoadingSkeleton rows={4} />
  }

  if (pets.length === 0) {
    return (
      <div>
        <PageHeader title="Book a Service" subtitle="Select a pet, center, service, and preferred slot." />
        <EmptyState
          icon={<PawPrint className="h-6 w-6" />}
          title="Add a pet first"
          description="You need at least one pet profile in your account before booking grooming, daycare, or wellness."
          action={
            <Link to="/customer/pets">
              <Button>Go to My Pets</Button>
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Book a Service"
        subtitle="Choose your center, active service, variant, and preferred time slot. Server validates availability and pricing."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Selection Flow */}
        <div className="lg:col-span-8 space-y-6">
          {/* Step 1: Center & Category Filter */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F5C52]">
              1. Location & Service Category
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Care Center" required>
                <Select
                  value={locationId}
                  onChange={(e) => {
                    setLocationId(e.target.value)
                    setServiceId('')
                  }}
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} ({loc.city})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField label="Filter by Category">
                <Select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value as ServiceCategory | '')
                    setServiceId('')
                  }}
                >
                  <option value="">All Categories</option>
                  <option value="GROOMING">Grooming</option>
                  <option value="DAYCARE">Daycare</option>
                  <option value="WELLNESS">Wellness</option>
                </Select>
              </FormField>
            </div>

            {/* Active Services List */}
            <div className="pt-1">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5C564F]">
                Select an Active Service <span className="text-[#C43C2E]">*</span>
              </p>
              {servicesQuery.isLoading ? (
                <LoadingSkeleton rows={2} />
              ) : services.length === 0 ? (
                <Alert tone="info">
                  No active services match this location and category filter.
                </Alert>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {services.map((svc) => {
                    const active = svc.id === serviceId
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => setServiceId(svc.id)}
                        className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#0F5C52] bg-[#E6F2F0]/60 ring-2 ring-[#0F5C52]/20'
                            : 'border-[#E7E0D6] bg-white hover:border-[#0F5C52]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <CategoryBadge category={svc.category} />
                          <span className="tabular-nums text-sm font-extrabold text-[#0F5C52]">
                            {formatPaise(svc.base_price_paise)}
                          </span>
                        </div>
                        <p className="mt-2 font-bold text-[#1E1B18]">{svc.name}</p>
                        {svc.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-[#615950]">
                            {svc.description}
                          </p>
                        )}
                        <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#7D7469]">
                          <Clock className="h-3 w-3" />
                          {formatDuration(svc.duration_minutes)}
                        </p>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* Step 2: Pet, Variant & Time Slot */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F5C52]">
              2. Pet, Variant & Preferred Slot
            </h2>

            {createMutation.error instanceof ApiError && (
              <Alert tone="danger" title={`Booking rejected (${createMutation.error.code})`}>
                {createMutation.error.message}
              </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Select Pet" required>
                <Select value={petId} onChange={(e) => setPetId(e.target.value)}>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.breed || p.species})
                    </option>
                  ))}
                </Select>
              </FormField>

              {selectedService && selectedService.variants.length > 0 && (
                <FormField label="Service Variant" required>
                  <Select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                    {selectedService.variants
                      .filter((v) => v.is_active !== false)
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                          {v.additional_price_paise > 0
                            ? ` (+${formatPaise(v.additional_price_paise)})`
                            : ' (Included)'}
                        </option>
                      ))}
                  </Select>
                </FormField>
              )}

              {selectedService?.category === 'DAYCARE' && (
                <FormField label="Daycare Session Type" required>
                  <Select
                    value={bookingType}
                    onChange={(e) => setBookingType(e.target.value as BookingType)}
                  >
                    <option value="DAYCARE_HOURLY">Hourly Daycare</option>
                    <option value="DAYCARE_HALF_DAY">Half Day Daycare</option>
                    <option value="DAYCARE_FULL_DAY">Full Day Daycare</option>
                  </Select>
                </FormField>
              )}

              <FormField
                label="Start Date & Time (Your Local Time)"
                required
                hint="Normalized to UTC ISO 8601 when sent to the API."
              >
                <Input
                  type="datetime-local"
                  value={startsAtLocal}
                  onChange={(e) => setStartsAtLocal(e.target.value)}
                />
              </FormField>

              <FormField
                label="Promotion Code (Optional)"
                hint="Validated server-side if applicable."
              >
                <Input
                  value={promotionCode}
                  onChange={(e) => setPromotionCode(e.target.value.toUpperCase())}
                  placeholder="e.g., WELCOME10"
                />
              </FormField>
            </div>

            {selectedService?.category === 'DAYCARE' && (
              <Alert tone="info" title="Daycare Vaccination Gate">
                Active Rabies & DHPP vaccinations are mandatory for daycare check-in. Check your
                pet’s vaccination status under <strong>My Pets</strong> to avoid check-in delays.
              </Alert>
            )}

            <FormField label="Special Instructions">
              <Textarea
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Shampoo preferences, anxiety triggers, feeding notes..."
              />
            </FormField>
          </Card>
        </div>

        {/* Right: Booking Summary Card */}
        <div className="lg:col-span-4">
          <Card className="sticky top-6 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-5 w-5 text-[#0F5C52]" />
              <h2 className="text-base font-bold text-[#1E1B18]">Booking Summary</h2>
            </div>

            {!selectedService ? (
              <p className="text-xs leading-relaxed text-[#7D7469]">
                Pick a service on the left to preview the estimated duration and base pricing
                snapshot.
              </p>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-[#FAF8F5] border border-[#EFE9E0] p-3.5 space-y-1.5">
                  <p className="font-bold text-[#1E1B18]">{selectedService.name}</p>
                  {selectedVariant && (
                    <p className="text-xs text-[#615950]">Variant: {selectedVariant.name}</p>
                  )}
                  <p className="inline-flex items-center gap-1 text-xs text-[#615950]">
                    <MapPin className="h-3.5 w-3.5 text-[#0F5C52]" />
                    {locations.find((l) => l.id === locationId)?.name}
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-[#615950]">
                    <Clock className="h-3.5 w-3.5 text-[#0F5C52]" />
                    Est. duration: {formatDuration(estimatedMinutes)}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-[#EFE9E0] pt-3 text-xs">
                  <div className="flex justify-between text-[#615950]">
                    <span>Base service</span>
                    <span className="tabular-nums">
                      {formatPaise(selectedService.base_price_paise)}
                    </span>
                  </div>
                  {selectedVariant && selectedVariant.additional_price_paise > 0 && (
                    <div className="flex justify-between text-[#615950]">
                      <span>Variant add-on</span>
                      <span className="tabular-nums">
                        +{formatPaise(selectedVariant.additional_price_paise)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#EFE9E0] pt-2 text-sm font-extrabold text-[#1E1B18]">
                    <span>Estimated Subtotal</span>
                    <span className="tabular-nums text-[#0F5C52]">
                      {formatPaise(estimatedPaise)}
                    </span>
                  </div>
                </div>

                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#7D7469]">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  Final price snapshot, end time, staff assignment, and any discounts are
                  authoritatively computed by the backend.
                </p>

                <Button
                  className="w-full"
                  size="lg"
                  disabled={!petId || !serviceId || !locationId || !startsAtLocal}
                  loading={createMutation.isPending}
                  onClick={() => createMutation.mutate()}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Submit Booking Request
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
