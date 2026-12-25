/**
 * Single typed API client module (per AGENT.md Section 3).
 * Components never scatter raw fetch() calls; all server communication routes here.
 *
 * Connected to the FastAPI backend by default (`VITE_API_BASE_URL`, defaulting to
 * `http://localhost:8000`). Set `VITE_USE_MOCK_API=true` only for offline UI previews.
 */

import { API_BASE_URL, httpRequest } from './httpClient'
import { mockAdapter, resetMockState } from './mockAdapter'
import type {
  AssignStaffRequest,
  BookingCreate,
  BookingRead,
  BookingReschedule,
  BookingStatusUpdate,
  CheckOutRequest,
  DashboardFilterParams,
  DashboardSummary,
  DaycareCheckoutResponse,
  InvoiceDetailRead,
  InvoiceRead,
  ListBookingsParams,
  ListDueVaccinationsParams,
  ListInvoicesParams,
  ListServicesParams,
  ListStaffParams,
  LocationCreate,
  LocationRead,
  LocationUpdate,
  LoginRequest,
  Page,
  PaymentCreate,
  PaymentRecordResponse,
  PetCreate,
  PetRead,
  PetUpdate,
  ProfileUpdate,
  RegisterRequest,
  ServiceCreate,
  ServiceRead,
  ServiceUpdate,
  ServiceVariantCreate,
  ServiceVariantRef,
  ServiceVariantUpdate,
  StaffCreate,
  StaffProfileRead,
  StaffUtilisationResponse,
  TokenResponse,
  UserRead,
  VaccinationCreate,
  VaccinationRead,
} from './types'

export const USE_MOCK_API =
  (import.meta.env.VITE_USE_MOCK_API as string | undefined) === 'true'

export { API_BASE_URL, resetMockState }

function normalizeStartBound(value?: string): string | undefined {
  if (!value) return undefined
  if (value.includes('T')) return value
  return new Date(`${value}T00:00:00`).toISOString()
}

function normalizeEndBound(value?: string): string | undefined {
  if (!value) return undefined
  if (value.includes('T')) return value
  return new Date(`${value}T23:59:59.999`).toISOString()
}

export const api = {
  // --- Health ---
  health(): Promise<{ status: string }> {
    if (USE_MOCK_API) return Promise.resolve({ status: 'ok' })
    return httpRequest<{ status: string }>('/health', { auth: false })
  },

  // --- Auth ---
  register(payload: RegisterRequest): Promise<TokenResponse> {
    if (USE_MOCK_API) return mockAdapter.register(payload)
    return httpRequest<TokenResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    })
  },

  login(payload: LoginRequest): Promise<TokenResponse> {
    if (USE_MOCK_API) return mockAdapter.login(payload)
    return httpRequest<TokenResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      auth: false,
    })
  },

  getMe(): Promise<UserRead> {
    if (USE_MOCK_API) return mockAdapter.getMe()
    return httpRequest<UserRead>('/auth/me')
  },

  updateMe(payload: ProfileUpdate): Promise<UserRead> {
    if (USE_MOCK_API) return mockAdapter.updateMe(payload)
    return httpRequest<UserRead>('/auth/me', { method: 'PATCH', body: payload })
  },

  // --- Pets & Vaccinations ---
  listPets(params?: {
    page?: number
    page_size?: number
    owner_id?: string
  }): Promise<Page<PetRead>> {
    if (USE_MOCK_API) return mockAdapter.listPets(params)
    return httpRequest<Page<PetRead>>('/pets', { query: params })
  },

  createPet(payload: PetCreate): Promise<PetRead> {
    if (USE_MOCK_API) return mockAdapter.createPet(payload)
    return httpRequest<PetRead>('/pets', { method: 'POST', body: payload })
  },

  getPet(petId: string): Promise<PetRead> {
    if (USE_MOCK_API) return mockAdapter.getPet(petId)
    return httpRequest<PetRead>(`/pets/${petId}`)
  },

  updatePet(petId: string, payload: PetUpdate): Promise<PetRead> {
    if (USE_MOCK_API) return mockAdapter.updatePet(petId, payload)
    return httpRequest<PetRead>(`/pets/${petId}`, { method: 'PATCH', body: payload })
  },

  async listPetVaccinations(petId: string): Promise<VaccinationRead[]> {
    if (USE_MOCK_API) return mockAdapter.listPetVaccinations(petId)
    const page = await httpRequest<Page<VaccinationRead>>(`/pets/${petId}/vaccinations`, {
      query: { page: 1, page_size: 100 },
    })
    return page.items
  },

  createPetVaccination(petId: string, payload: VaccinationCreate): Promise<VaccinationRead> {
    if (USE_MOCK_API) return mockAdapter.createPetVaccination(petId, payload)
    return httpRequest<VaccinationRead>(`/pets/${petId}/vaccinations`, {
      method: 'POST',
      body: payload,
    })
  },

  listDueVaccinations(params?: ListDueVaccinationsParams): Promise<Page<VaccinationRead>> {
    if (USE_MOCK_API) return mockAdapter.listDueVaccinations(params)
    return httpRequest<Page<VaccinationRead>>('/vaccinations/due', {
      query: params as Record<string, string | number | boolean | undefined>,
    })
  },

  // --- Locations, Services, Variants & Staff ---
  async listLocations(includeInactive = false): Promise<LocationRead[]> {
    if (USE_MOCK_API) return mockAdapter.listLocations(includeInactive)
    const page = await httpRequest<Page<LocationRead>>('/locations', {
      query: { page: 1, page_size: 100 },
      auth: false,
    })
    return page.items
  },

  createLocation(payload: LocationCreate): Promise<LocationRead> {
    if (USE_MOCK_API) return mockAdapter.createLocation(payload)
    return httpRequest<LocationRead>('/locations', { method: 'POST', body: payload })
  },

  updateLocation(id: string, payload: LocationUpdate): Promise<LocationRead> {
    if (USE_MOCK_API) return mockAdapter.updateLocation(id, payload)
    return httpRequest<LocationRead>(`/locations/${id}`, { method: 'PATCH', body: payload })
  },

  listServices(params?: ListServicesParams): Promise<Page<ServiceRead>> {
    if (USE_MOCK_API) return mockAdapter.listServices(params)
    return httpRequest<Page<ServiceRead>>('/services', {
      query: {
        category: params?.category,
        location_id: params?.location_id,
        // Admin views omit is_active to receive both active & inactive services;
        // public/customer views always receive active services.
        is_active: params?.include_inactive ? undefined : true,
        page: params?.page,
        page_size: params?.page_size,
      },
    })
  },

  createService(payload: ServiceCreate): Promise<ServiceRead> {
    if (USE_MOCK_API) return mockAdapter.createService(payload)
    return httpRequest<ServiceRead>('/services', { method: 'POST', body: payload })
  },

  updateService(id: string, payload: ServiceUpdate): Promise<ServiceRead> {
    if (USE_MOCK_API) return mockAdapter.updateService(id, payload)
    return httpRequest<ServiceRead>(`/services/${id}`, { method: 'PATCH', body: payload })
  },

  createVariant(serviceId: string, payload: ServiceVariantCreate): Promise<ServiceVariantRef> {
    if (USE_MOCK_API) return mockAdapter.createVariant(serviceId, payload)
    return httpRequest<ServiceVariantRef>(`/services/${serviceId}/variants`, {
      method: 'POST',
      body: payload,
    })
  },

  updateVariant(variantId: string, payload: ServiceVariantUpdate): Promise<ServiceVariantRef> {
    if (USE_MOCK_API) return mockAdapter.updateVariant(variantId, payload)
    return httpRequest<ServiceVariantRef>(`/service-variants/${variantId}`, {
      method: 'PATCH',
      body: payload,
    })
  },

  listStaff(params?: ListStaffParams): Promise<Page<StaffProfileRead>> {
    if (USE_MOCK_API) return mockAdapter.listStaff(params)
    return httpRequest<Page<StaffProfileRead>>('/staff', {
      query: params as Record<string, string | number | boolean | undefined>,
    })
  },

  createStaff(payload: StaffCreate): Promise<StaffProfileRead> {
    if (USE_MOCK_API) return mockAdapter.createStaff(payload)
    return httpRequest<StaffProfileRead>('/staff', { method: 'POST', body: payload })
  },

  // --- Bookings & Daycare ---
  listBookings(params?: ListBookingsParams): Promise<Page<BookingRead>> {
    if (USE_MOCK_API) return mockAdapter.listBookings(params)
    return httpRequest<Page<BookingRead>>('/bookings', {
      query: {
        status: params?.status,
        category: params?.category,
        location_id: params?.location_id,
        staff_id: params?.staff_id,
        from: normalizeStartBound(params?.from),
        to: normalizeEndBound(params?.to),
        page: params?.page,
        page_size: params?.page_size,
      },
    })
  },

  getBooking(bookingId: string): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.getBooking(bookingId)
    return httpRequest<BookingRead>(`/bookings/${bookingId}`)
  },

  createBooking(payload: BookingCreate): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.createBooking(payload)
    return httpRequest<BookingRead>('/bookings', { method: 'POST', body: payload })
  },

  updateBookingStatus(bookingId: string, payload: BookingStatusUpdate): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.updateBookingStatus(bookingId, payload)
    return httpRequest<BookingRead>(`/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: payload,
    })
  },

  rescheduleBooking(bookingId: string, payload: BookingReschedule): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.rescheduleBooking(bookingId, payload)
    return httpRequest<BookingRead>(`/bookings/${bookingId}/reschedule`, {
      method: 'PATCH',
      body: payload,
    })
  },

  assignStaff(bookingId: string, payload: AssignStaffRequest): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.assignStaff(bookingId, payload)
    return httpRequest<BookingRead>(`/bookings/${bookingId}/assign-staff`, {
      method: 'POST',
      body: payload,
    })
  },

  checkInDaycare(bookingId: string): Promise<BookingRead> {
    if (USE_MOCK_API) return mockAdapter.checkInDaycare(bookingId)
    return httpRequest<BookingRead>(`/bookings/${bookingId}/check-in`, { method: 'POST' })
  },

  checkOutDaycare(
    bookingId: string,
    payload?: CheckOutRequest,
  ): Promise<DaycareCheckoutResponse> {
    if (USE_MOCK_API) return mockAdapter.checkOutDaycare(bookingId, payload)
    return httpRequest<DaycareCheckoutResponse>(`/bookings/${bookingId}/check-out`, {
      method: 'POST',
      body: payload ?? {},
    })
  },

  // --- Invoices & Payments ---
  listInvoices(params?: ListInvoicesParams): Promise<Page<InvoiceRead>> {
    if (USE_MOCK_API) return mockAdapter.listInvoices(params)
    return httpRequest<Page<InvoiceDetailRead>>('/invoices', {
      query: {
        status: params?.status,
        overdue: params?.overdue,
        from: normalizeStartBound(params?.from),
        to: normalizeEndBound(params?.to),
        page: params?.page,
        page_size: params?.page_size,
      },
    })
  },

  getInvoice(invoiceId: string): Promise<InvoiceDetailRead> {
    if (USE_MOCK_API) return mockAdapter.getInvoice(invoiceId)
    return httpRequest<InvoiceDetailRead>(`/invoices/${invoiceId}`)
  },

  recordPayment(
    invoiceId: string,
    payload: PaymentCreate,
    idempotencyKey?: string,
  ): Promise<PaymentRecordResponse> {
    if (USE_MOCK_API) return mockAdapter.recordPayment(invoiceId, payload)
    return httpRequest<PaymentRecordResponse>(`/invoices/${invoiceId}/payments`, {
      method: 'POST',
      body: payload,
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    })
  },

  // --- Dashboard ---
  getDashboardSummary(params?: DashboardFilterParams): Promise<DashboardSummary> {
    if (USE_MOCK_API) return mockAdapter.getDashboardSummary(params)
    return httpRequest<DashboardSummary>('/dashboard/summary', {
      query: {
        from: normalizeStartBound(params?.from),
        to: normalizeEndBound(params?.to),
        category: params?.category,
        location_id: params?.location_id,
      },
    })
  },

  getStaffUtilisation(params?: DashboardFilterParams): Promise<StaffUtilisationResponse> {
    if (USE_MOCK_API) return mockAdapter.getStaffUtilisation(params)
    return httpRequest<StaffUtilisationResponse>('/dashboard/staff-utilisation', {
      query: {
        from: normalizeStartBound(params?.from),
        to: normalizeEndBound(params?.to),
        category: params?.category,
        location_id: params?.location_id,
      },
    })
  },
}
