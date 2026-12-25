/**
 * Canonical DTOs and enums aligned with API_CONTRACT.md v1 and backend schemas.
 * Do not invent undocumented fields; all money values are integer paise and
 * all timestamps are UTC ISO 8601 strings.
 */

export type UserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER'

export type VaccinationStatus = 'COMPLETED' | 'DUE_SOON' | 'OVERDUE'

export type ServiceCategory = 'GROOMING' | 'DAYCARE' | 'WELLNESS'

export type BookingType =
  | 'APPOINTMENT'
  | 'DAYCARE_HOURLY'
  | 'DAYCARE_HALF_DAY'
  | 'DAYCARE_FULL_DAY'

export type BookingStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'NO_SHOW'

export type InvoiceStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID'

export type PaymentMethod = 'UPI' | 'CASH' | 'CARD' | 'BANK_TRANSFER'

export type PaymentStatus = 'RECORDED' | 'FAILED' | 'REFUNDED'

// Standard Error Envelope (API_CONTRACT.md Section 1)
export interface ErrorDetail {
  field: string
  issue: string
}

export interface ErrorBody {
  code: string
  message: string
  details: ErrorDetail[]
}

export interface ErrorResponse {
  error: ErrorBody
}

export class ApiError extends Error {
  status: number
  code: string
  details: ErrorDetail[]

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Standard Pagination Envelope (API_CONTRACT.md Section 1)
export interface Page<T> {
  items: T[]
  page: number
  page_size: number
  total: number
  pages: number
}

// Auth & User DTOs
export interface UserRead {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: UserRole
  is_active: boolean
}

export interface RegisterRequest {
  full_name: string
  email: string
  password: string
  phone?: string | null
}

export interface LoginRequest {
  email: string
  password: string
}

export interface ProfileUpdate {
  full_name?: string | null
  phone?: string | null
}

export interface TokenResponse {
  user: UserRead
  access_token: string
  token_type: 'bearer'
  expires_in: number
}

// Pet & Vaccination DTOs
export interface PetRead {
  id: string
  owner_id: string
  name: string
  species: string
  breed: string | null
  date_of_birth: string | null
  sex?: string | null
  weight_kg: number | null
  allergies: string | null
  medical_conditions: string | null
  notes: string | null
}

export interface PetCreate {
  name: string
  species: string
  breed?: string | null
  date_of_birth?: string | null
  sex?: string | null
  weight_kg?: number | null
  allergies?: string | null
  medical_conditions?: string | null
  notes?: string | null
}

export interface PetUpdate extends Partial<PetCreate> {
  is_active?: boolean
}

export interface VaccinationRead {
  id: string
  pet_id: string
  vaccination_name: string
  administered_on: string | null
  next_due_on: string | null
  status: VaccinationStatus
  veterinarian_notes: string | null
  recorded_by: string | null
  // Optional display enrichment for due list UI (safe fallback when absent)
  pet_name?: string
}

export interface VaccinationCreate {
  vaccination_name: string
  administered_on?: string | null
  next_due_on?: string | null
  veterinarian_notes?: string | null
}

// Catalogue, Locations & Staff DTOs
export interface LocationRef {
  id: string
  name: string
}

export interface LocationRead extends LocationRef {
  address: string
  city: string
  timezone: string
  is_active: boolean
}

export interface LocationCreate {
  name: string
  address: string
  city: string
  timezone?: string
}

export interface LocationUpdate {
  name?: string
  address?: string
  city?: string
  timezone?: string
  is_active?: boolean
}

export interface ServiceVariantRef {
  id: string
  name: string
  additional_price_paise: number
  duration_delta_minutes: number
  is_active?: boolean
}

export interface ServiceRead {
  id: string
  name: string
  category: ServiceCategory
  description: string | null
  base_price_paise: number
  duration_minutes: number
  is_active: boolean
  locations: LocationRef[]
  variants: ServiceVariantRef[]
}

export interface ServiceCreate {
  name: string
  category: ServiceCategory
  description?: string | null
  base_price_paise: number
  duration_minutes: number
  location_ids: string[]
  is_active?: boolean
}

export interface ServiceUpdate {
  name?: string
  category?: ServiceCategory
  description?: string | null
  base_price_paise?: number
  duration_minutes?: number
  location_ids?: string[]
  is_active?: boolean
}

export interface ServiceVariantCreate {
  name: string
  additional_price_paise: number
  duration_delta_minutes: number
  is_active?: boolean
}

export interface ServiceVariantUpdate {
  name?: string
  additional_price_paise?: number
  duration_delta_minutes?: number
  is_active?: boolean
}

export interface StaffProfileRead {
  id: string
  user_id: string
  full_name: string
  email: string
  phone: string | null
  title: string | null
  service_categories: ServiceCategory[] | null
  is_available: boolean
}

export interface StaffCreate {
  full_name: string
  email: string
  password: string
  phone?: string | null
  title?: string | null
  service_categories?: ServiceCategory[] | null
  is_available?: boolean
}

// Booking & Daycare DTOs
export interface PetRef {
  id: string
  name: string
}

export interface BookingServiceRef {
  id: string
  name: string
  category: ServiceCategory
}

export interface BookingVariantRef {
  id: string
  name: string
}

export interface StaffRef {
  id: string
  full_name: string
}

export interface BookingRead {
  id: string
  customer_id: string
  pet: PetRef
  service: BookingServiceRef
  variant: BookingVariantRef | null
  location: LocationRef
  staff: StaffRef | null
  booking_type: BookingType
  starts_at: string
  ends_at: string
  checked_in_at?: string | null
  checked_out_at?: string | null
  status: BookingStatus
  special_instructions: string | null
  base_price_snapshot_paise: number
  variant_price_snapshot_paise: number
}

export interface BookingCreate {
  pet_id: string
  service_id: string
  variant_id?: string | null
  location_id: string
  starts_at: string
  booking_type: BookingType
  special_instructions?: string | null
  promotion_code?: string | null
}

export interface BookingStatusUpdate {
  status: BookingStatus
  note?: string | null
}

export interface BookingReschedule {
  starts_at: string
}

export interface AssignStaffRequest {
  staff_id: string
}

export interface CheckOutRequest {
  checked_out_at?: string | null
}

export interface DaycareCheckoutResponse {
  booking: BookingRead
  invoice: InvoiceRead
  extra_charge_paise: number
}

// Billing DTOs
export interface InvoiceItemRead {
  id: string
  description: string
  item_type: string
  quantity: number
  unit_price_paise: number
  line_total_paise: number
}

export interface PaymentCreate {
  amount_paise: number
  method: PaymentMethod
  reference?: string | null
}

export interface PaymentRead {
  id: string
  invoice_id: string
  amount_paise: number
  method: PaymentMethod
  reference: string | null
  status: PaymentStatus
  received_at: string
  recorded_by: string | null
}

export interface InvoiceRead {
  id: string
  invoice_number: string
  booking_id: string
  subtotal_paise: number
  discount_paise: number
  tax_paise: number
  total_paise: number
  amount_paid_paise: number
  outstanding_paise: number
  status: InvoiceStatus
  due_at: string | null
}

export interface InvoiceDetailRead extends InvoiceRead {
  items: InvoiceItemRead[]
  payments: PaymentRead[]
}

export interface PaymentRecordResponse {
  invoice: InvoiceDetailRead
  payment: PaymentRead
}

// Dashboard DTOs
export interface DashboardSummary {
  registered_customers: number
  registered_pets: number
  todays_bookings: number
  active_memberships: number
  revenue_paise: number
  outstanding_paise: number
  vaccinations_due: number
}

export interface StaffUtilisationItem {
  staff_id: string
  staff_name: string
  assigned_bookings: number
  completed_bookings: number
  booked_minutes: number
}

export interface StaffUtilisationResponse {
  items: StaffUtilisationItem[]
}

// Query Parameter Types
export interface ListServicesParams {
  category?: ServiceCategory
  location_id?: string
  include_inactive?: boolean
  page?: number
  page_size?: number
}

export interface ListBookingsParams {
  status?: BookingStatus
  category?: ServiceCategory
  location_id?: string
  staff_id?: string
  from?: string
  to?: string
  page?: number
  page_size?: number
}

export interface ListInvoicesParams {
  status?: InvoiceStatus
  overdue?: boolean
  from?: string
  to?: string
  page?: number
  page_size?: number
}

export interface ListStaffParams {
  location_id?: string
  service_category?: ServiceCategory
  is_available?: boolean
  page?: number
  page_size?: number
}

export interface ListDueVaccinationsParams {
  from?: string
  to?: string
  page?: number
  page_size?: number
}

export interface DashboardFilterParams {
  from?: string
  to?: string
  category?: ServiceCategory
  location_id?: string
}
