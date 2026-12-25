/**
 * Contract-compliant in-browser Mock API Adapter.
 * Implements API_CONTRACT.md v1 business rules, error codes, role authorization,
 * booking conflict detection, daycare vaccination gate, invoice generation, and
 * payment arithmetic so the frontend can be developed and demonstrated end-to-end
 * without backend integration.
 */

import { authStore } from '../lib/authStore'
import { createInitialMockState, type MockStoreState, type MockUserRecord } from './mockData'
import {
  ApiError,
  type AssignStaffRequest,
  type BookingCreate,
  type BookingRead,
  type BookingReschedule,
  type BookingStatus,
  type BookingStatusUpdate,
  type CheckOutRequest,
  type DashboardFilterParams,
  type DashboardSummary,
  type DaycareCheckoutResponse,
  type InvoiceDetailRead,
  type InvoiceItemRead,
  type InvoiceRead,
  type ListBookingsParams,
  type ListDueVaccinationsParams,
  type ListInvoicesParams,
  type ListServicesParams,
  type ListStaffParams,
  type LocationCreate,
  type LocationRead,
  type LocationUpdate,
  type LoginRequest,
  type Page,
  type PaymentCreate,
  type PaymentRead,
  type PaymentRecordResponse,
  type PetCreate,
  type PetRead,
  type PetUpdate,
  type ProfileUpdate,
  type RegisterRequest,
  type ServiceCreate,
  type ServiceRead,
  type ServiceUpdate,
  type ServiceVariantCreate,
  type ServiceVariantRef,
  type ServiceVariantUpdate,
  type StaffCreate,
  type StaffProfileRead,
  type StaffUtilisationResponse,
  type TokenResponse,
  type UserRead,
  type VaccinationCreate,
  type VaccinationRead,
  type VaccinationStatus,
} from './types'

const REQUIRED_DAYCARE_VACCINES = ['RABIES', 'DHPP']
const DAYCARE_GRACE_MINUTES = 15
const DAYCARE_EXTRA_CHARGE_PER_HOUR_PAISE = 5000

const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  REQUESTED: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  NO_SHOW: [],
}

const ACTIVE_CONFLICT_STATUSES: BookingStatus[] = ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS']

let state: MockStoreState = createInitialMockState()

export function resetMockState(): void {
  state = createInitialMockState()
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

async function latency(ms = 140): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

function toSafeUser(user: MockUserRecord): UserRead {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    is_active: user.is_active,
  }
}

function makeMockToken(userId: string): string {
  return `mock-jwt.${userId}.${Date.now()}`
}

function getCurrentUser(): MockUserRecord {
  const token = authStore.getToken()
  if (!token || !token.startsWith('mock-jwt.')) {
    authStore.notifyUnauthorized()
    throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required. Please sign in.')
  }
  const userId = token.split('.')[1]
  const user = state.users.find((u) => u.id === userId)
  if (!user) {
    authStore.notifyUnauthorized()
    throw new ApiError(401, 'UNAUTHENTICATED', 'Session is invalid or expired.')
  }
  if (!user.is_active) {
    throw new ApiError(403, 'ACCOUNT_INACTIVE', 'This account has been deactivated.')
  }
  return user
}

function requireRoles(user: MockUserRecord, roles: Array<MockUserRecord['role']>): void {
  if (!roles.includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.')
  }
}

function paginate<T>(items: T[], page = 1, pageSize = 20): Page<T> {
  const safePage = Math.max(1, page)
  const safeSize = Math.min(100, Math.max(1, pageSize))
  const total = items.length
  const pages = total === 0 ? 0 : Math.ceil(total / safeSize)
  const offset = (safePage - 1) * safeSize
  return {
    items: items.slice(offset, offset + safeSize),
    page: safePage,
    page_size: safeSize,
    total,
    pages,
  }
}

function computeVaccinationStatus(nextDueOn: string | null): VaccinationStatus {
  if (!nextDueOn) return 'COMPLETED'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [y, m, d] = nextDueOn.split('-').map(Number)
  const due = new Date(y, m - 1, d)
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'OVERDUE'
  if (diffDays <= 30) return 'DUE_SOON'
  return 'COMPLETED'
}

function rangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  const sA = new Date(startA).getTime()
  const eA = new Date(endA).getTime()
  const sB = new Date(startB).getTime()
  const eB = new Date(endB).getTime()
  return sA < eB && eA > sB
}

function ensureNoBookingConflict(
  startsAt: string,
  endsAt: string,
  petId: string,
  staffId: string | null,
  excludeBookingId?: string,
): void {
  for (const existing of state.bookings) {
    if (existing.id === excludeBookingId) continue
    if (!ACTIVE_CONFLICT_STATUSES.includes(existing.status)) continue
    if (!rangesOverlap(existing.starts_at, existing.ends_at, startsAt, endsAt)) continue

    if (existing.pet.id === petId) {
      throw new ApiError(
        409,
        'BOOKING_CONFLICT',
        `${existing.pet.name} already has an overlapping booking during this time slot.`,
        [{ field: 'starts_at', issue: 'overlaps_existing_pet_booking' }],
      )
    }
    if (staffId && existing.staff?.id === staffId) {
      throw new ApiError(
        409,
        'BOOKING_CONFLICT',
        `Assigned staff member ${existing.staff.full_name} is unavailable for this time slot.`,
        [{ field: 'starts_at', issue: 'overlaps_existing_staff_booking' }],
      )
    }
  }
}

function ensureInvoiceForBooking(
  booking: BookingRead,
  extraChargePaise = 0,
): InvoiceDetailRead {
  const existing = state.invoices.find((inv) => inv.booking_id === booking.id)
  if (existing) {
    if (extraChargePaise > 0 && !existing.items.some((i) => i.item_type === 'DAYCARE_EXTRA')) {
      existing.items.push({
        id: uuid(),
        description: 'Daycare extended stay charge',
        item_type: 'DAYCARE_EXTRA',
        quantity: 1,
        unit_price_paise: extraChargePaise,
        line_total_paise: extraChargePaise,
      })
      existing.subtotal_paise += extraChargePaise
      existing.total_paise = existing.subtotal_paise - existing.discount_paise + existing.tax_paise
      existing.outstanding_paise = Math.max(0, existing.total_paise - existing.amount_paid_paise)
      existing.status =
        existing.outstanding_paise === 0
          ? 'PAID'
          : existing.amount_paid_paise > 0
            ? 'PARTIALLY_PAID'
            : 'CONFIRMED'
    }
    return existing
  }

  const items: InvoiceItemRead[] = [
    {
      id: uuid(),
      description: `${booking.service.name} (Base)`,
      item_type: 'SERVICE',
      quantity: 1,
      unit_price_paise: booking.base_price_snapshot_paise,
      line_total_paise: booking.base_price_snapshot_paise,
    },
  ]

  if (booking.variant && booking.variant_price_snapshot_paise > 0) {
    items.push({
      id: uuid(),
      description: `Variant: ${booking.variant.name}`,
      item_type: 'VARIANT',
      quantity: 1,
      unit_price_paise: booking.variant_price_snapshot_paise,
      line_total_paise: booking.variant_price_snapshot_paise,
    })
  }

  if (extraChargePaise > 0) {
    items.push({
      id: uuid(),
      description: 'Daycare extended stay charge',
      item_type: 'DAYCARE_EXTRA',
      quantity: 1,
      unit_price_paise: extraChargePaise,
      line_total_paise: extraChargePaise,
    })
  }

  const subtotal = items.reduce((sum, item) => sum + item.line_total_paise, 0)
  const due = new Date()
  due.setUTCDate(due.getUTCDate() + 7)
  const num = String(state.invoiceSeq++).padStart(5, '0')

  const invoice: InvoiceDetailRead = {
    id: uuid(),
    invoice_number: `PW-2026-${num}`,
    booking_id: booking.id,
    subtotal_paise: subtotal,
    discount_paise: 0,
    tax_paise: 0,
    total_paise: subtotal,
    amount_paid_paise: 0,
    outstanding_paise: subtotal,
    status: 'CONFIRMED',
    due_at: due.toISOString(),
    items,
    payments: [],
  }
  state.invoices = [invoice, ...state.invoices]
  return invoice
}

function stripInvoiceDetails(inv: InvoiceDetailRead): InvoiceRead {
  const { items: _items, payments: _payments, ...summary } = inv
  return summary
}

export const mockAdapter = {
  // --- Auth ---
  async register(payload: RegisterRequest): Promise<TokenResponse> {
    await latency()
    const normalizedEmail = payload.email.trim().toLowerCase()
    if (state.users.some((u) => u.email === normalizedEmail)) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.', [
        { field: 'email', issue: 'already_registered' },
      ])
    }
    const newUser: MockUserRecord = {
      id: uuid(),
      full_name: payload.full_name.trim(),
      email: normalizedEmail,
      phone: payload.phone?.trim() || null,
      role: 'CUSTOMER', // Forced server-side
      is_active: true,
      password: payload.password,
    }
    state.users.push(newUser)
    const token = makeMockToken(newUser.id)
    return {
      user: toSafeUser(newUser),
      access_token: token,
      token_type: 'bearer',
      expires_in: 3600,
    }
  },

  async login(payload: LoginRequest): Promise<TokenResponse> {
    await latency()
    const normalizedEmail = payload.email.trim().toLowerCase()
    const user = state.users.find((u) => u.email === normalizedEmail)
    if (!user || user.password !== payload.password) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.')
    }
    if (!user.is_active) {
      throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Your account is inactive. Contact support.')
    }
    return {
      user: toSafeUser(user),
      access_token: makeMockToken(user.id),
      token_type: 'bearer',
      expires_in: 3600,
    }
  },

  async getMe(): Promise<UserRead> {
    await latency(80)
    return toSafeUser(getCurrentUser())
  },

  async updateMe(payload: ProfileUpdate): Promise<UserRead> {
    await latency()
    const user = getCurrentUser()
    if (payload.full_name !== undefined && payload.full_name !== null) {
      user.full_name = payload.full_name.trim()
    }
    if (payload.phone !== undefined) {
      user.phone = payload.phone?.trim() || null
    }
    return toSafeUser(user)
  },

  // --- Pets & Vaccinations ---
  async listPets(params?: { page?: number; page_size?: number; owner_id?: string }): Promise<Page<PetRead>> {
    await latency()
    const user = getCurrentUser()
    let list = [...state.pets]
    if (user.role === 'CUSTOMER') {
      list = list.filter((p) => p.owner_id === user.id)
    } else if (user.role === 'STAFF') {
      // Operational context: pets linked to bookings assigned to this staff
      const assignedPetIds = new Set(
        state.bookings.filter((b) => b.staff?.id === user.id).map((b) => b.pet.id),
      )
      list = list.filter((p) => assignedPetIds.has(p.id))
    } else if (params?.owner_id) {
      list = list.filter((p) => p.owner_id === params.owner_id)
    }
    return paginate(list, params?.page, params?.page_size)
  },

  async createPet(payload: PetCreate): Promise<PetRead> {
    await latency()
    const user = getCurrentUser()
    requireRoles(user, ['CUSTOMER'])
    const pet: PetRead = {
      id: uuid(),
      owner_id: user.id,
      name: payload.name.trim(),
      species: payload.species.trim().toUpperCase(),
      breed: payload.breed?.trim() || null,
      date_of_birth: payload.date_of_birth || null,
      sex: payload.sex || null,
      weight_kg: payload.weight_kg ?? null,
      allergies: payload.allergies?.trim() || null,
      medical_conditions: payload.medical_conditions?.trim() || null,
      notes: payload.notes?.trim() || null,
    }
    state.pets = [pet, ...state.pets]
    return pet
  },

  async getPet(petId: string): Promise<PetRead> {
    await latency(100)
    const user = getCurrentUser()
    const pet = state.pets.find((p) => p.id === petId)
    if (!pet) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Pet not found.')
    if (user.role === 'CUSTOMER' && pet.owner_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You cannot access another customer’s pet.')
    }
    return pet
  },

  async updatePet(petId: string, payload: PetUpdate): Promise<PetRead> {
    await latency()
    const user = getCurrentUser()
    const pet = state.pets.find((p) => p.id === petId)
    if (!pet) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Pet not found.')
    if (user.role === 'CUSTOMER' && pet.owner_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only update your own pets.')
    }
    if (user.role === 'STAFF') {
      throw new ApiError(403, 'FORBIDDEN', 'Staff cannot modify pet profile ownership records.')
    }
    if (payload.name !== undefined) pet.name = payload.name.trim()
    if (payload.species !== undefined) pet.species = payload.species.trim().toUpperCase()
    if (payload.breed !== undefined) pet.breed = payload.breed?.trim() || null
    if (payload.date_of_birth !== undefined) pet.date_of_birth = payload.date_of_birth || null
    if (payload.sex !== undefined) pet.sex = payload.sex || null
    if (payload.weight_kg !== undefined) pet.weight_kg = payload.weight_kg ?? null
    if (payload.allergies !== undefined) pet.allergies = payload.allergies?.trim() || null
    if (payload.medical_conditions !== undefined) {
      pet.medical_conditions = payload.medical_conditions?.trim() || null
    }
    if (payload.notes !== undefined) pet.notes = payload.notes?.trim() || null
    return { ...pet }
  },

  async listPetVaccinations(petId: string): Promise<VaccinationRead[]> {
    await latency(100)
    const user = getCurrentUser()
    const pet = state.pets.find((p) => p.id === petId)
    if (!pet) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Pet not found.')
    if (user.role === 'CUSTOMER' && pet.owner_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Access denied.')
    }
    return state.vaccinations
      .filter((v) => v.pet_id === petId)
      .map((v) => ({ ...v, pet_name: pet.name, status: computeVaccinationStatus(v.next_due_on) }))
  },

  async createPetVaccination(petId: string, payload: VaccinationCreate): Promise<VaccinationRead> {
    await latency()
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])
    const pet = state.pets.find((p) => p.id === petId)
    if (!pet) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Pet not found.')
    if (
      payload.administered_on &&
      payload.next_due_on &&
      payload.next_due_on < payload.administered_on
    ) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        'Next due date cannot be earlier than administered date.',
        [{ field: 'next_due_on', issue: 'must_be_after_administered_on' }],
      )
    }
    const record: VaccinationRead = {
      id: uuid(),
      pet_id: pet.id,
      pet_name: pet.name,
      vaccination_name: payload.vaccination_name.trim(),
      administered_on: payload.administered_on || null,
      next_due_on: payload.next_due_on || null,
      status: computeVaccinationStatus(payload.next_due_on || null),
      veterinarian_notes: payload.veterinarian_notes?.trim() || null,
      recorded_by: user.id,
    }
    state.vaccinations = [record, ...state.vaccinations]
    return record
  },

  async listDueVaccinations(params?: ListDueVaccinationsParams): Promise<Page<VaccinationRead>> {
    await latency()
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])
    let list = state.vaccinations
      .map((v) => {
        const pet = state.pets.find((p) => p.id === v.pet_id)
        return {
          ...v,
          pet_name: pet?.name ?? v.pet_name ?? 'Unknown Pet',
          status: computeVaccinationStatus(v.next_due_on),
        }
      })
      .filter((v) => v.status === 'OVERDUE' || v.status === 'DUE_SOON')

    if (params?.from) {
      list = list.filter((v) => !v.next_due_on || v.next_due_on >= params.from!)
    }
    if (params?.to) {
      list = list.filter((v) => !v.next_due_on || v.next_due_on <= params.to!)
    }
    list.sort((a, b) => (a.next_due_on ?? '').localeCompare(b.next_due_on ?? ''))
    return paginate(list, params?.page, params?.page_size)
  },

  // --- Locations, Services, Variants & Staff ---
  async listLocations(includeInactive = false): Promise<LocationRead[]> {
    await latency(90)
    return state.locations.filter((l) => (includeInactive ? true : l.is_active))
  },

  async createLocation(payload: LocationCreate): Promise<LocationRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const loc: LocationRead = {
      id: uuid(),
      name: payload.name.trim(),
      address: payload.address.trim(),
      city: payload.city.trim(),
      timezone: payload.timezone?.trim() || 'Asia/Kolkata',
      is_active: true,
    }
    state.locations = [...state.locations, loc]
    return loc
  },

  async updateLocation(id: string, payload: LocationUpdate): Promise<LocationRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const loc = state.locations.find((l) => l.id === id)
    if (!loc) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Location not found.')
    if (payload.name !== undefined) loc.name = payload.name.trim()
    if (payload.address !== undefined) loc.address = payload.address.trim()
    if (payload.city !== undefined) loc.city = payload.city.trim()
    if (payload.timezone !== undefined) loc.timezone = payload.timezone.trim()
    if (payload.is_active !== undefined) loc.is_active = payload.is_active
    return { ...loc }
  },

  async listServices(params?: ListServicesParams): Promise<Page<ServiceRead>> {
    await latency(100)
    let list = [...state.services]
    if (!params?.include_inactive) {
      list = list.filter((s) => s.is_active)
    }
    if (params?.category) {
      list = list.filter((s) => s.category === params.category)
    }
    if (params?.location_id) {
      list = list.filter((s) => s.locations.some((l) => l.id === params.location_id))
    }
    return paginate(list, params?.page, params?.page_size)
  },

  async createService(payload: ServiceCreate): Promise<ServiceRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const locs = state.locations
      .filter((l) => payload.location_ids.includes(l.id))
      .map((l) => ({ id: l.id, name: l.name }))
    const svc: ServiceRead = {
      id: uuid(),
      name: payload.name.trim(),
      category: payload.category,
      description: payload.description?.trim() || null,
      base_price_paise: payload.base_price_paise,
      duration_minutes: payload.duration_minutes,
      is_active: payload.is_active ?? true,
      locations: locs,
      variants: [],
    }
    state.services = [svc, ...state.services]
    return svc
  },

  async updateService(id: string, payload: ServiceUpdate): Promise<ServiceRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const svc = state.services.find((s) => s.id === id)
    if (!svc) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Service not found.')
    if (payload.name !== undefined) svc.name = payload.name.trim()
    if (payload.category !== undefined) svc.category = payload.category
    if (payload.description !== undefined) svc.description = payload.description?.trim() || null
    if (payload.base_price_paise !== undefined) svc.base_price_paise = payload.base_price_paise
    if (payload.duration_minutes !== undefined) svc.duration_minutes = payload.duration_minutes
    if (payload.is_active !== undefined) svc.is_active = payload.is_active
    if (payload.location_ids !== undefined) {
      svc.locations = state.locations
        .filter((l) => payload.location_ids!.includes(l.id))
        .map((l) => ({ id: l.id, name: l.name }))
    }
    return { ...svc }
  },

  async createVariant(serviceId: string, payload: ServiceVariantCreate): Promise<ServiceVariantRef> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const svc = state.services.find((s) => s.id === serviceId)
    if (!svc) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Service not found.')
    if (svc.variants.some((v) => v.name.toLowerCase() === payload.name.trim().toLowerCase())) {
      throw new ApiError(409, 'BAD_REQUEST', 'A variant with this name already exists for this service.')
    }
    const variant: ServiceVariantRef = {
      id: uuid(),
      name: payload.name.trim(),
      additional_price_paise: payload.additional_price_paise,
      duration_delta_minutes: payload.duration_delta_minutes,
      is_active: payload.is_active ?? true,
    }
    svc.variants = [...svc.variants, variant]
    return variant
  },

  async updateVariant(variantId: string, payload: ServiceVariantUpdate): Promise<ServiceVariantRef> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    for (const svc of state.services) {
      const variant = svc.variants.find((v) => v.id === variantId)
      if (variant) {
        if (payload.name !== undefined) variant.name = payload.name.trim()
        if (payload.additional_price_paise !== undefined) {
          variant.additional_price_paise = payload.additional_price_paise
        }
        if (payload.duration_delta_minutes !== undefined) {
          variant.duration_delta_minutes = payload.duration_delta_minutes
        }
        if (payload.is_active !== undefined) variant.is_active = payload.is_active
        return { ...variant }
      }
    }
    throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Service variant not found.')
  },

  async listStaff(params?: ListStaffParams): Promise<Page<StaffProfileRead>> {
    await latency(100)
    requireRoles(getCurrentUser(), ['ADMIN'])
    let list = [...state.staffProfiles]
    if (params?.service_category) {
      list = list.filter((s) => s.service_categories?.includes(params.service_category!))
    }
    if (params?.is_available !== undefined) {
      list = list.filter((s) => s.is_available === params.is_available)
    }
    return paginate(list, params?.page, params?.page_size)
  },

  async createStaff(payload: StaffCreate): Promise<StaffProfileRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN'])
    const normalizedEmail = payload.email.trim().toLowerCase()
    if (state.users.some((u) => u.email === normalizedEmail)) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'This email is already registered.', [
        { field: 'email', issue: 'already_registered' },
      ])
    }
    const userId = uuid()
    state.users.push({
      id: userId,
      full_name: payload.full_name.trim(),
      email: normalizedEmail,
      phone: payload.phone?.trim() || null,
      role: 'STAFF',
      is_active: true,
      password: payload.password,
    })
    const profile: StaffProfileRead = {
      id: uuid(),
      user_id: userId,
      full_name: payload.full_name.trim(),
      email: normalizedEmail,
      phone: payload.phone?.trim() || null,
      title: payload.title?.trim() || null,
      service_categories: payload.service_categories ?? [],
      is_available: payload.is_available ?? true,
    }
    state.staffProfiles = [profile, ...state.staffProfiles]
    return profile
  },

  // --- Bookings & Daycare ---
  async listBookings(params?: ListBookingsParams): Promise<Page<BookingRead>> {
    await latency()
    const user = getCurrentUser()
    let list = [...state.bookings]

    if (user.role === 'CUSTOMER') {
      list = list.filter((b) => b.customer_id === user.id)
    } else if (user.role === 'STAFF') {
      list = list.filter((b) => b.staff?.id === user.id)
    }

    if (params?.status) list = list.filter((b) => b.status === params.status)
    if (params?.category) list = list.filter((b) => b.service.category === params.category)
    if (params?.location_id) list = list.filter((b) => b.location.id === params.location_id)
    if (params?.staff_id && user.role === 'ADMIN') {
      list = list.filter((b) => b.staff?.id === params.staff_id)
    }
    if (params?.from) {
      const fromTs = new Date(params.from).getTime()
      list = list.filter((b) => new Date(b.starts_at).getTime() >= fromTs)
    }
    if (params?.to) {
      const toTs = new Date(params.to).getTime()
      list = list.filter((b) => new Date(b.starts_at).getTime() <= toTs)
    }

    list.sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime())
    return paginate(list, params?.page, params?.page_size)
  },

  async getBooking(bookingId: string): Promise<BookingRead> {
    await latency(90)
    const user = getCurrentUser()
    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')
    if (user.role === 'CUSTOMER' && booking.customer_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only view your own bookings.')
    }
    if (user.role === 'STAFF' && booking.staff?.id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'This booking is not assigned to you.')
    }
    return { ...booking }
  },

  async createBooking(payload: BookingCreate): Promise<BookingRead> {
    await latency(200)
    const user = getCurrentUser()
    requireRoles(user, ['CUSTOMER', 'ADMIN'])

    const pet = state.pets.find((p) => p.id === payload.pet_id)
    if (!pet) {
      throw new ApiError(404, 'PET_NOT_FOUND', 'Selected pet was not found.')
    }
    if (user.role === 'CUSTOMER' && pet.owner_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only book services for your own pets.')
    }

    const service = state.services.find((s) => s.id === payload.service_id && s.is_active)
    if (!service) {
      throw new ApiError(422, 'SERVICE_UNAVAILABLE', 'Selected service is not currently active.')
    }

    const location = service.locations.find((l) => l.id === payload.location_id)
    if (!location) {
      throw new ApiError(
        422,
        'SERVICE_UNAVAILABLE',
        'Selected service is not offered at the chosen location.',
        [{ field: 'location_id', issue: 'service_not_offered_here' }],
      )
    }

    let variant: ServiceVariantRef | null = null
    if (payload.variant_id) {
      variant = service.variants.find((v) => v.id === payload.variant_id) ?? null
      if (!variant) {
        throw new ApiError(422, 'INVALID_VARIANT', 'Selected variant does not belong to this service.', [
          { field: 'variant_id', issue: 'invalid_variant_for_service' },
        ])
      }
    }

    const totalMinutes = Math.max(15, service.duration_minutes + (variant?.duration_delta_minutes ?? 0))
    const startDate = new Date(payload.starts_at)
    if (Number.isNaN(startDate.getTime())) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Invalid start date/time.', [
        { field: 'starts_at', issue: 'invalid_iso_timestamp' },
      ])
    }
    const endDate = new Date(startDate.getTime() + totalMinutes * 60_000)

    // Auto-pick first eligible available staff member with no overlap, or leave unassigned
    const eligibleStaff = state.staffProfiles.filter(
      (s) => s.is_available && s.service_categories?.includes(service.category),
    )
    let assignedStaff: { id: string; full_name: string } | null = null
    for (const candidate of eligibleStaff) {
      const hasStaffConflict = state.bookings.some(
        (b) =>
          ACTIVE_CONFLICT_STATUSES.includes(b.status) &&
          b.staff?.id === candidate.user_id &&
          rangesOverlap(b.starts_at, b.ends_at, startDate.toISOString(), endDate.toISOString()),
      )
      if (!hasStaffConflict) {
        assignedStaff = { id: candidate.user_id, full_name: candidate.full_name }
        break
      }
    }

    ensureNoBookingConflict(
      startDate.toISOString(),
      endDate.toISOString(),
      pet.id,
      assignedStaff?.id ?? null,
    )

    const booking: BookingRead = {
      id: uuid(),
      customer_id: user.role === 'CUSTOMER' ? user.id : pet.owner_id,
      pet: { id: pet.id, name: pet.name },
      service: { id: service.id, name: service.name, category: service.category },
      variant: variant ? { id: variant.id, name: variant.name } : null,
      location: { id: location.id, name: location.name },
      staff: assignedStaff,
      booking_type: payload.booking_type,
      starts_at: startDate.toISOString(),
      ends_at: endDate.toISOString(),
      status: 'REQUESTED',
      special_instructions: payload.special_instructions?.trim() || null,
      base_price_snapshot_paise: service.base_price_paise,
      variant_price_snapshot_paise: variant?.additional_price_paise ?? 0,
    }

    state.bookings = [booking, ...state.bookings]
    return booking
  },

  async updateBookingStatus(bookingId: string, payload: BookingStatusUpdate): Promise<BookingRead> {
    await latency()
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])

    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')
    if (user.role === 'STAFF' && booking.staff?.id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only assigned staff or an admin can update this booking.')
    }

    const allowed = ALLOWED_TRANSITIONS[booking.status]
    if (!allowed.includes(payload.status)) {
      throw new ApiError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition booking from ${booking.status} to ${payload.status}.`,
        [{ field: 'status', issue: `allowed: ${allowed.join(', ') || 'none'}` }],
      )
    }

    booking.status = payload.status
    if (payload.note?.trim()) {
      booking.special_instructions = booking.special_instructions
        ? `${booking.special_instructions}\n[Note] ${payload.note.trim()}`
        : `[Note] ${payload.note.trim()}`
    }

    if (payload.status === 'COMPLETED') {
      ensureInvoiceForBooking(booking)
    }

    return { ...booking }
  },

  async rescheduleBooking(bookingId: string, payload: BookingReschedule): Promise<BookingRead> {
    await latency()
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])

    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')
    if (user.role === 'STAFF' && booking.staff?.id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only assigned staff or an admin can reschedule.')
    }
    if (!['REQUESTED', 'CONFIRMED'].includes(booking.status)) {
      throw new ApiError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot reschedule a booking in ${booking.status} status.`,
      )
    }

    const durationMs =
      new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime()
    const newStart = new Date(payload.starts_at)
    const newEnd = new Date(newStart.getTime() + Math.max(15 * 60_000, durationMs))

    ensureNoBookingConflict(
      newStart.toISOString(),
      newEnd.toISOString(),
      booking.pet.id,
      booking.staff?.id ?? null,
      booking.id,
    )

    booking.starts_at = newStart.toISOString()
    booking.ends_at = newEnd.toISOString()
    return { ...booking }
  },

  async assignStaff(bookingId: string, payload: AssignStaffRequest): Promise<BookingRead> {
    await latency()
    requireRoles(getCurrentUser(), ['ADMIN', 'STAFF'])

    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')

    const staffProfile = state.staffProfiles.find((s) => s.user_id === payload.staff_id)
    if (!staffProfile) {
      throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Staff member not found.')
    }
    if (!staffProfile.is_available) {
      throw new ApiError(422, 'VALIDATION_ERROR', `${staffProfile.full_name} is currently unavailable.`)
    }
    if (
      staffProfile.service_categories &&
      staffProfile.service_categories.length > 0 &&
      !staffProfile.service_categories.includes(booking.service.category)
    ) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        `${staffProfile.full_name} is not qualified for ${booking.service.category} services.`,
      )
    }

    ensureNoBookingConflict(
      booking.starts_at,
      booking.ends_at,
      booking.pet.id,
      staffProfile.user_id,
      booking.id,
    )

    booking.staff = { id: staffProfile.user_id, full_name: staffProfile.full_name }
    return { ...booking }
  },

  async checkInDaycare(bookingId: string): Promise<BookingRead> {
    await latency(180)
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])

    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')
    if (user.role === 'STAFF' && booking.staff?.id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only assigned staff or an admin can check in this booking.')
    }
    if (booking.service.category !== 'DAYCARE') {
      throw new ApiError(400, 'BAD_REQUEST', 'Check-in is only applicable to daycare bookings.')
    }
    if (booking.status !== 'CONFIRMED') {
      throw new ApiError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Daycare booking must be CONFIRMED to check in (currently ${booking.status}).`,
      )
    }

    // Critical Business Invariant #6: Vaccination gate
    const petVax = state.vaccinations.filter((v) => v.pet_id === booking.pet.id)
    const failures: Array<{ field: string; issue: string }> = []
    const todayStr = new Date().toISOString().slice(0, 10)

    for (const required of REQUIRED_DAYCARE_VACCINES) {
      const matching = petVax.filter(
        (v) => v.vaccination_name.trim().toUpperCase() === required && v.administered_on !== null,
      )
      if (matching.length === 0) {
        failures.push({ field: required, issue: 'missing_required_vaccination' })
        continue
      }
      const hasValid = matching.some((v) => !v.next_due_on || v.next_due_on >= todayStr)
      if (!hasValid) {
        failures.push({ field: required, issue: 'vaccination_overdue' })
      }
    }

    if (failures.length > 0) {
      const names = failures.map((f) => `${f.field} (${f.issue.replace(/_/g, ' ')})`).join(', ')
      throw new ApiError(
        422,
        'VACCINATION_REQUIREMENT_NOT_MET',
        `Daycare check-in blocked for ${booking.pet.name}: mandatory vaccination requirement not met — ${names}.`,
        failures,
      )
    }

    booking.checked_in_at = new Date().toISOString()
    booking.status = 'IN_PROGRESS'
    return { ...booking }
  },

  async checkOutDaycare(
    bookingId: string,
    payload?: CheckOutRequest,
  ): Promise<DaycareCheckoutResponse> {
    await latency(180)
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])

    const booking = state.bookings.find((b) => b.id === bookingId)
    if (!booking) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Booking not found.')
    if (user.role === 'STAFF' && booking.staff?.id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only assigned staff or an admin can check out.')
    }
    if (booking.status !== 'IN_PROGRESS' || !booking.checked_in_at) {
      throw new ApiError(
        409,
        'INVALID_STATUS_TRANSITION',
        'Pet must be checked in (IN_PROGRESS) before checking out.',
      )
    }

    const checkoutTime = payload?.checked_out_at ? new Date(payload.checked_out_at) : new Date()
    const scheduledEnd = new Date(booking.ends_at)
    const lateMinutes = Math.floor((checkoutTime.getTime() - scheduledEnd.getTime()) / 60_000)

    let extraChargePaise = 0
    if (lateMinutes > DAYCARE_GRACE_MINUTES) {
      const billableHours = Math.ceil((lateMinutes - DAYCARE_GRACE_MINUTES) / 60)
      extraChargePaise = billableHours * DAYCARE_EXTRA_CHARGE_PER_HOUR_PAISE
    }

    booking.checked_out_at = checkoutTime.toISOString()
    booking.status = 'COMPLETED'
    const invoice = ensureInvoiceForBooking(booking, extraChargePaise)

    return {
      booking: { ...booking },
      invoice: stripInvoiceDetails(invoice),
      extra_charge_paise: extraChargePaise,
    }
  },

  // --- Invoices & Payments ---
  async listInvoices(params?: ListInvoicesParams): Promise<Page<InvoiceRead>> {
    await latency()
    const user = getCurrentUser()
    let list = state.invoices.map((inv) => {
      const booking = state.bookings.find((b) => b.id === inv.booking_id)
      return { inv, booking }
    })

    if (user.role === 'CUSTOMER') {
      list = list.filter(({ booking }) => booking?.customer_id === user.id)
    } else if (user.role === 'STAFF') {
      list = list.filter(({ booking }) => booking?.staff?.id === user.id)
    }

    if (params?.status) {
      list = list.filter(({ inv }) => inv.status === params.status)
    }
    if (params?.overdue) {
      const now = Date.now()
      list = list.filter(
        ({ inv }) =>
          inv.outstanding_paise > 0 && inv.due_at !== null && new Date(inv.due_at).getTime() < now,
      )
    }

    return paginate(
      list.map(({ inv }) => stripInvoiceDetails(inv)),
      params?.page,
      params?.page_size,
    )
  },

  async getInvoice(invoiceId: string): Promise<InvoiceDetailRead> {
    await latency(90)
    const user = getCurrentUser()
    const inv = state.invoices.find((i) => i.id === invoiceId)
    if (!inv) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Invoice not found.')
    const booking = state.bookings.find((b) => b.id === inv.booking_id)
    if (user.role === 'CUSTOMER' && booking?.customer_id !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only view your own invoices.')
    }
    return { ...inv, items: [...inv.items], payments: [...inv.payments] }
  },

  async recordPayment(invoiceId: string, payload: PaymentCreate): Promise<PaymentRecordResponse> {
    await latency(160)
    const user = getCurrentUser()
    requireRoles(user, ['STAFF', 'ADMIN'])

    const inv = state.invoices.find((i) => i.id === invoiceId)
    if (!inv) throw new ApiError(404, 'RESOURCE_NOT_FOUND', 'Invoice not found.')
    if (inv.status === 'PAID' || inv.outstanding_paise <= 0) {
      throw new ApiError(409, 'INVOICE_ALREADY_PAID', 'This invoice has already been paid in full.')
    }
    if (payload.amount_paise <= 0) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Payment amount must be greater than zero.', [
        { field: 'amount_paise', issue: 'must_be_positive' },
      ])
    }
    if (payload.amount_paise > inv.outstanding_paise) {
      throw new ApiError(
        422,
        'PAYMENT_EXCEEDS_BALANCE',
        `Payment exceeds the outstanding balance of ₹${(inv.outstanding_paise / 100).toFixed(2)}.`,
        [{ field: 'amount_paise', issue: 'exceeds_outstanding_balance' }],
      )
    }

    const payment: PaymentRead = {
      id: uuid(),
      invoice_id: inv.id,
      amount_paise: payload.amount_paise,
      method: payload.method,
      reference: payload.reference?.trim() || null,
      status: 'RECORDED',
      received_at: new Date().toISOString(),
      recorded_by: user.id,
    }

    inv.payments = [payment, ...inv.payments]
    inv.amount_paid_paise += payment.amount_paise
    inv.outstanding_paise = Math.max(0, inv.total_paise - inv.amount_paid_paise)
    inv.status = inv.outstanding_paise === 0 ? 'PAID' : 'PARTIALLY_PAID'

    return {
      invoice: { ...inv, items: [...inv.items], payments: [...inv.payments] },
      payment,
    }
  },

  // --- Admin Dashboard ---
  async getDashboardSummary(params?: DashboardFilterParams): Promise<DashboardSummary> {
    await latency(120)
    requireRoles(getCurrentUser(), ['ADMIN'])

    const filteredBookings = state.bookings.filter((b) => {
      if (params?.category && b.service.category !== params.category) return false
      if (params?.location_id && b.location.id !== params.location_id) return false
      if (params?.from && b.starts_at.slice(0, 10) < params.from) return false
      if (params?.to && b.starts_at.slice(0, 10) > params.to) return false
      return true
    })
    const filteredBookingIds = new Set(filteredBookings.map((b) => b.id))

    const todayStr = new Date().toISOString().slice(0, 10)
    const todaysBookings = filteredBookings.filter(
      (b) => b.starts_at.slice(0, 10) === todayStr && !['CANCELLED', 'REJECTED'].includes(b.status),
    ).length

    const revenuePaise = state.invoices
      .filter((inv) => filteredBookingIds.has(inv.booking_id))
      .flatMap((inv) => inv.payments)
      .filter((p) => p.status === 'RECORDED')
      .reduce((sum, p) => sum + p.amount_paise, 0)

    const outstandingPaise = state.invoices
      .filter((inv) => filteredBookingIds.has(inv.booking_id) && inv.status !== 'VOID')
      .reduce((sum, inv) => sum + Math.max(0, inv.outstanding_paise), 0)

    const vaccinationsDue = state.vaccinations.filter((v) => {
      const s = computeVaccinationStatus(v.next_due_on)
      return s === 'OVERDUE' || s === 'DUE_SOON'
    }).length

    return {
      registered_customers: state.users.filter((u) => u.role === 'CUSTOMER').length,
      registered_pets: state.pets.length,
      todays_bookings: todaysBookings,
      active_memberships: state.activeMembershipsCount,
      revenue_paise: revenuePaise,
      outstanding_paise: outstandingPaise,
      vaccinations_due: vaccinationsDue,
    }
  },

  async getStaffUtilisation(params?: DashboardFilterParams): Promise<StaffUtilisationResponse> {
    await latency(120)
    requireRoles(getCurrentUser(), ['ADMIN'])

    const filteredBookings = state.bookings.filter((b) => {
      if (params?.category && b.service.category !== params.category) return false
      if (params?.location_id && b.location.id !== params.location_id) return false
      if (params?.from && b.starts_at.slice(0, 10) < params.from) return false
      if (params?.to && b.starts_at.slice(0, 10) > params.to) return false
      return true
    })

    const items = state.staffProfiles.map((sp) => {
      const staffBookings = filteredBookings.filter((b) => b.staff?.id === sp.user_id)
      const completed = staffBookings.filter((b) => b.status === 'COMPLETED').length
      const bookedMinutes = staffBookings
        .filter((b) => !['CANCELLED', 'REJECTED'].includes(b.status))
        .reduce((acc, b) => {
          const mins = Math.round(
            (new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60_000,
          )
          return acc + Math.max(0, mins)
        }, 0)

      return {
        staff_id: sp.user_id,
        staff_name: sp.full_name,
        assigned_bookings: staffBookings.length,
        completed_bookings: completed,
        booked_minutes: bookedMinutes,
      }
    })

    return { items }
  },
}
