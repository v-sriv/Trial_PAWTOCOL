import type {
  BookingRead,
  InvoiceDetailRead,
  LocationRead,
  PetRead,
  ServiceRead,
  StaffProfileRead,
  UserRead,
  VaccinationRead,
} from './types'

export interface MockUserRecord extends UserRead {
  password: string
}

export interface MockStoreState {
  users: MockUserRecord[]
  staffProfiles: StaffProfileRead[]
  locations: LocationRead[]
  services: ServiceRead[]
  pets: PetRead[]
  vaccinations: VaccinationRead[]
  bookings: BookingRead[]
  invoices: InvoiceDetailRead[]
  invoiceSeq: number
  activeMembershipsCount: number
}

// Deterministic UUIDs for stable demo references
export const DEMO_IDS = {
  adminUser: '11111111-1111-4111-8111-111111111101',
  staffAaravUser: '11111111-1111-4111-8111-111111111102',
  staffMeeraUser: '11111111-1111-4111-8111-111111111103',
  customerSarahUser: '11111111-1111-4111-8111-111111111104',
  customerRohanUser: '11111111-1111-4111-8111-111111111105',

  staffAaravProfile: '22222222-2222-4222-8222-222222222201',
  staffMeeraProfile: '22222222-2222-4222-8222-222222222202',

  locPune: '33333333-3333-4333-8333-333333333301',
  locMumbai: '33333333-3333-4333-8333-333333333302',

  svcGrooming: '44444444-4444-4444-8444-444444444401',
  svcDaycare: '44444444-4444-4444-8444-444444444402',
  svcWellness: '44444444-4444-4444-8444-444444444403',
  svcExpressBath: '44444444-4444-4444-8444-444444444404',

  varSmallBreed: '55555555-5555-4555-8555-555555555501',
  varLargeBreed: '55555555-5555-4555-8555-555555555502',
  varDeshedding: '55555555-5555-4555-8555-555555555503',
  varHalfDay: '55555555-5555-4555-8555-555555555504',
  varFullDay: '55555555-5555-4555-8555-555555555505',
  varStandardCheckup: '55555555-5555-4555-8555-555555555506',
  varSeniorPanel: '55555555-5555-4555-8555-555555555507',
  varExpressStd: '55555555-5555-4555-8555-555555555508',

  petBruno: '66666666-6666-4666-8666-666666666601',
  petMilo: '66666666-6666-4666-8666-666666666602',
  petLuna: '66666666-6666-4666-8666-666666666603',

  booking1: '77777777-7777-4777-8777-777777777701',
  booking2: '77777777-7777-4777-8777-777777777702',
  booking3: '77777777-7777-4777-8777-777777777703',
  booking4: '77777777-7777-4777-8777-777777777704',
  booking5: '77777777-7777-4777-8777-777777777705',
  booking6: '77777777-7777-4777-8777-777777777706',

  invoice1: '88888888-8888-4888-8888-888888888801',
  invoice2: '88888888-8888-4888-8888-888888888802',
} as const

export const DEMO_ACCOUNTS = [
  {
    role: 'CUSTOMER' as const,
    label: 'Sarah Fernandes (Customer)',
    email: 'sarah@example.com',
    password: 'SarahPass123!',
    description: 'Owns Bruno (healthy) & Milo (overdue Rabies)',
  },
  {
    role: 'STAFF' as const,
    label: 'Aarav Kulkarni (Staff)',
    email: 'aarav@pawtocol.in',
    password: 'StaffPass123!',
    description: 'Senior Groomer & Daycare Lead',
  },
  {
    role: 'ADMIN' as const,
    label: 'Priya Deshmukh (Admin)',
    email: 'admin@pawtocol.in',
    password: 'AdminPass123!',
    description: 'Operations & Multi-location Admin',
  },
]

function isoOffsetDays(daysFromNow: number, hourUtc: number, minuteUtc = 0): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + daysFromNow)
  d.setUTCHours(hourUtc, minuteUtc, 0, 0)
  return d.toISOString()
}

function dateOffsetDays(daysFromNow: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function createInitialMockState(): MockStoreState {
  const locations: LocationRead[] = [
    {
      id: DEMO_IDS.locPune,
      name: 'Pune Central',
      address: '42 Fergusson College Road, Shivajinagar',
      city: 'Pune',
      timezone: 'Asia/Kolkata',
      is_active: true,
    },
    {
      id: DEMO_IDS.locMumbai,
      name: 'Mumbai Bandra',
      address: '18 Pali Hill Lane, Bandra West',
      city: 'Mumbai',
      timezone: 'Asia/Kolkata',
      is_active: true,
    },
  ]

  const services: ServiceRead[] = [
    {
      id: DEMO_IDS.svcGrooming,
      name: 'Full Spa Grooming',
      category: 'GROOMING',
      description: 'Organic bath, breed-specific trim, ear cleaning, sanitary trim & nail care.',
      base_price_paise: 120000,
      duration_minutes: 90,
      is_active: true,
      locations: [
        { id: DEMO_IDS.locPune, name: 'Pune Central' },
        { id: DEMO_IDS.locMumbai, name: 'Mumbai Bandra' },
      ],
      variants: [
        {
          id: DEMO_IDS.varSmallBreed,
          name: 'Small breed',
          additional_price_paise: 0,
          duration_delta_minutes: -15,
          is_active: true,
        },
        {
          id: DEMO_IDS.varLargeBreed,
          name: 'Large breed',
          additional_price_paise: 60000,
          duration_delta_minutes: 0,
          is_active: true,
        },
        {
          id: DEMO_IDS.varDeshedding,
          name: 'De-shedding Spa',
          additional_price_paise: 45000,
          duration_delta_minutes: 30,
          is_active: true,
        },
      ],
    },
    {
      id: DEMO_IDS.svcDaycare,
      name: 'Supervised Daycare',
      category: 'DAYCARE',
      description:
        'Climate-controlled play zones, hydration breaks & enrichment supervision. Mandatory Rabies & DHPP required.',
      base_price_paise: 80000,
      duration_minutes: 240,
      is_active: true,
      locations: [
        { id: DEMO_IDS.locPune, name: 'Pune Central' },
        { id: DEMO_IDS.locMumbai, name: 'Mumbai Bandra' },
      ],
      variants: [
        {
          id: DEMO_IDS.varHalfDay,
          name: 'Half Day (4 hrs)',
          additional_price_paise: 0,
          duration_delta_minutes: 0,
          is_active: true,
        },
        {
          id: DEMO_IDS.varFullDay,
          name: 'Full Day (8 hrs)',
          additional_price_paise: 60000,
          duration_delta_minutes: 240,
          is_active: true,
        },
      ],
    },
    {
      id: DEMO_IDS.svcWellness,
      name: 'Wellness & Preventive Checkup',
      category: 'WELLNESS',
      description: 'Head-to-tail physical assessment, coat check, dental score & vaccination consultation.',
      base_price_paise: 150000,
      duration_minutes: 45,
      is_active: true,
      locations: [{ id: DEMO_IDS.locPune, name: 'Pune Central' }],
      variants: [
        {
          id: DEMO_IDS.varStandardCheckup,
          name: 'Standard Checkup',
          additional_price_paise: 0,
          duration_delta_minutes: 0,
          is_active: true,
        },
        {
          id: DEMO_IDS.varSeniorPanel,
          name: 'Senior Pet Panel',
          additional_price_paise: 90000,
          duration_delta_minutes: 15,
          is_active: true,
        },
      ],
    },
    {
      id: DEMO_IDS.svcExpressBath,
      name: 'Express Bath & Nail Trim',
      category: 'GROOMING',
      description: 'Quick hypoallergenic wash, blow-dry, brush-out and paw balm finish.',
      base_price_paise: 65000,
      duration_minutes: 45,
      is_active: true,
      locations: [{ id: DEMO_IDS.locMumbai, name: 'Mumbai Bandra' }],
      variants: [
        {
          id: DEMO_IDS.varExpressStd,
          name: 'Standard',
          additional_price_paise: 0,
          duration_delta_minutes: 0,
          is_active: true,
        },
      ],
    },
  ]

  const users: MockUserRecord[] = [
    {
      id: DEMO_IDS.adminUser,
      full_name: 'Priya Deshmukh',
      email: 'admin@pawtocol.in',
      phone: '+91 98200 10001',
      role: 'ADMIN',
      is_active: true,
      password: 'AdminPass123!',
    },
    {
      id: DEMO_IDS.staffAaravUser,
      full_name: 'Aarav Kulkarni',
      email: 'aarav@pawtocol.in',
      phone: '+91 98200 10002',
      role: 'STAFF',
      is_active: true,
      password: 'StaffPass123!',
    },
    {
      id: DEMO_IDS.staffMeeraUser,
      full_name: 'Meera Nair',
      email: 'meera@pawtocol.in',
      phone: '+91 98200 10003',
      role: 'STAFF',
      is_active: true,
      password: 'StaffPass123!',
    },
    {
      id: DEMO_IDS.customerSarahUser,
      full_name: 'Sarah Fernandes',
      email: 'sarah@example.com',
      phone: '+91 98200 20001',
      role: 'CUSTOMER',
      is_active: true,
      password: 'SarahPass123!',
    },
    {
      id: DEMO_IDS.customerRohanUser,
      full_name: 'Rohan Mehta',
      email: 'rohan@example.com',
      phone: '+91 98200 20002',
      role: 'CUSTOMER',
      is_active: true,
      password: 'RohanPass123!',
    },
  ]

  const staffProfiles: StaffProfileRead[] = [
    {
      id: DEMO_IDS.staffAaravProfile,
      user_id: DEMO_IDS.staffAaravUser,
      full_name: 'Aarav Kulkarni',
      email: 'aarav@pawtocol.in',
      phone: '+91 98200 10002',
      title: 'Senior Groomer & Daycare Lead',
      service_categories: ['GROOMING', 'DAYCARE'],
      is_available: true,
    },
    {
      id: DEMO_IDS.staffMeeraProfile,
      user_id: DEMO_IDS.staffMeeraUser,
      full_name: 'Meera Nair',
      email: 'meera@pawtocol.in',
      phone: '+91 98200 10003',
      title: 'Wellness & Care Specialist',
      service_categories: ['WELLNESS', 'DAYCARE'],
      is_available: true,
    },
  ]

  const pets: PetRead[] = [
    {
      id: DEMO_IDS.petBruno,
      owner_id: DEMO_IDS.customerSarahUser,
      name: 'Bruno',
      species: 'DOG',
      breed: 'Golden Retriever',
      date_of_birth: '2023-01-10',
      sex: 'MALE',
      weight_kg: 28.5,
      allergies: 'Chicken',
      medical_conditions: null,
      notes: 'Friendly with other dogs; loves warm water baths and peanut butter treats.',
    },
    {
      id: DEMO_IDS.petMilo,
      owner_id: DEMO_IDS.customerSarahUser,
      name: 'Milo',
      species: 'DOG',
      breed: 'Beagle',
      date_of_birth: '2024-04-18',
      sex: 'MALE',
      weight_kg: 11.2,
      allergies: null,
      medical_conditions: 'Mild ear sensitivity',
      notes: 'High energy — needs rabid booster update before daycare entry.',
    },
    {
      id: DEMO_IDS.petLuna,
      owner_id: DEMO_IDS.customerRohanUser,
      name: 'Luna',
      species: 'CAT',
      breed: 'Persian',
      date_of_birth: '2022-08-22',
      sex: 'FEMALE',
      weight_kg: 4.3,
      allergies: 'Dairy',
      medical_conditions: null,
      notes: 'Prefer quiet grooming station; gentle brushing around neck.',
    },
  ]

  const vaccinations: VaccinationRead[] = [
    {
      id: '99999999-9999-4999-8999-999999999901',
      pet_id: DEMO_IDS.petBruno,
      pet_name: 'Bruno',
      vaccination_name: 'Rabies',
      administered_on: dateOffsetDays(-120),
      next_due_on: dateOffsetDays(245),
      status: 'COMPLETED',
      veterinarian_notes: 'Annual booster administered, zero adverse reaction.',
      recorded_by: DEMO_IDS.staffMeeraUser,
    },
    {
      id: '99999999-9999-4999-8999-999999999902',
      pet_id: DEMO_IDS.petBruno,
      pet_name: 'Bruno',
      vaccination_name: 'DHPP',
      administered_on: dateOffsetDays(-90),
      next_due_on: dateOffsetDays(275),
      status: 'COMPLETED',
      veterinarian_notes: '7-in-1 core booster verified.',
      recorded_by: DEMO_IDS.staffMeeraUser,
    },
    {
      id: '99999999-9999-4999-8999-999999999903',
      pet_id: DEMO_IDS.petMilo,
      pet_name: 'Milo',
      vaccination_name: 'Rabies',
      administered_on: dateOffsetDays(-395),
      next_due_on: dateOffsetDays(-30),
      status: 'OVERDUE',
      veterinarian_notes: 'Booster overdue by 30 days — daycare check-in blocked until renewed.',
      recorded_by: DEMO_IDS.staffMeeraUser,
    },
    {
      id: '99999999-9999-4999-8999-999999999904',
      pet_id: DEMO_IDS.petMilo,
      pet_name: 'Milo',
      vaccination_name: 'DHPP',
      administered_on: dateOffsetDays(-180),
      next_due_on: dateOffsetDays(185),
      status: 'COMPLETED',
      veterinarian_notes: 'Valid core vaccination.',
      recorded_by: DEMO_IDS.staffMeeraUser,
    },
    {
      id: '99999999-9999-4999-8999-999999999905',
      pet_id: DEMO_IDS.petLuna,
      pet_name: 'Luna',
      vaccination_name: 'FVRCP',
      administered_on: dateOffsetDays(-355),
      next_due_on: dateOffsetDays(10),
      status: 'DUE_SOON',
      veterinarian_notes: 'Due within 10 days.',
      recorded_by: DEMO_IDS.staffMeeraUser,
    },
  ]

  const bookings: BookingRead[] = [
    {
      id: DEMO_IDS.booking1,
      customer_id: DEMO_IDS.customerSarahUser,
      pet: { id: DEMO_IDS.petBruno, name: 'Bruno' },
      service: { id: DEMO_IDS.svcGrooming, name: 'Full Spa Grooming', category: 'GROOMING' },
      variant: { id: DEMO_IDS.varLargeBreed, name: 'Large breed' },
      location: { id: DEMO_IDS.locPune, name: 'Pune Central' },
      staff: { id: DEMO_IDS.staffAaravUser, full_name: 'Aarav Kulkarni' },
      booking_type: 'APPOINTMENT',
      starts_at: isoOffsetDays(0, 5, 30),
      ends_at: isoOffsetDays(0, 7, 0),
      status: 'REQUESTED',
      special_instructions: 'Use hypoallergenic oatmeal shampoo; avoid chicken treats.',
      base_price_snapshot_paise: 120000,
      variant_price_snapshot_paise: 60000,
    },
    {
      id: DEMO_IDS.booking2,
      customer_id: DEMO_IDS.customerSarahUser,
      pet: { id: DEMO_IDS.petMilo, name: 'Milo' },
      service: { id: DEMO_IDS.svcDaycare, name: 'Supervised Daycare', category: 'DAYCARE' },
      variant: { id: DEMO_IDS.varHalfDay, name: 'Half Day (4 hrs)' },
      location: { id: DEMO_IDS.locPune, name: 'Pune Central' },
      staff: { id: DEMO_IDS.staffAaravUser, full_name: 'Aarav Kulkarni' },
      booking_type: 'DAYCARE_HALF_DAY',
      starts_at: isoOffsetDays(0, 8, 0),
      ends_at: isoOffsetDays(0, 12, 0),
      status: 'CONFIRMED',
      special_instructions: 'Check Rabies status before allowing group play.',
      base_price_snapshot_paise: 80000,
      variant_price_snapshot_paise: 0,
    },
    {
      id: DEMO_IDS.booking3,
      customer_id: DEMO_IDS.customerSarahUser,
      pet: { id: DEMO_IDS.petBruno, name: 'Bruno' },
      service: { id: DEMO_IDS.svcDaycare, name: 'Supervised Daycare', category: 'DAYCARE' },
      variant: { id: DEMO_IDS.varHalfDay, name: 'Half Day (4 hrs)' },
      location: { id: DEMO_IDS.locPune, name: 'Pune Central' },
      staff: { id: DEMO_IDS.staffAaravUser, full_name: 'Aarav Kulkarni' },
      booking_type: 'DAYCARE_HALF_DAY',
      starts_at: isoOffsetDays(0, 9, 0),
      ends_at: isoOffsetDays(0, 13, 0),
      status: 'CONFIRMED',
      special_instructions: 'Needs midday water bowl refill.',
      base_price_snapshot_paise: 80000,
      variant_price_snapshot_paise: 0,
    },
    {
      id: DEMO_IDS.booking4,
      customer_id: DEMO_IDS.customerRohanUser,
      pet: { id: DEMO_IDS.petLuna, name: 'Luna' },
      service: {
        id: DEMO_IDS.svcWellness,
        name: 'Wellness & Preventive Checkup',
        category: 'WELLNESS',
      },
      variant: { id: DEMO_IDS.varStandardCheckup, name: 'Standard Checkup' },
      location: { id: DEMO_IDS.locPune, name: 'Pune Central' },
      staff: { id: DEMO_IDS.staffMeeraUser, full_name: 'Meera Nair' },
      booking_type: 'APPOINTMENT',
      starts_at: isoOffsetDays(-2, 6, 0),
      ends_at: isoOffsetDays(-2, 6, 45),
      status: 'COMPLETED',
      special_instructions: 'Annual preventive checkup.',
      base_price_snapshot_paise: 150000,
      variant_price_snapshot_paise: 0,
    },
    {
      id: DEMO_IDS.booking5,
      customer_id: DEMO_IDS.customerSarahUser,
      pet: { id: DEMO_IDS.petBruno, name: 'Bruno' },
      service: { id: DEMO_IDS.svcGrooming, name: 'Full Spa Grooming', category: 'GROOMING' },
      variant: { id: DEMO_IDS.varLargeBreed, name: 'Large breed' },
      location: { id: DEMO_IDS.locPune, name: 'Pune Central' },
      staff: { id: DEMO_IDS.staffAaravUser, full_name: 'Aarav Kulkarni' },
      booking_type: 'APPOINTMENT',
      starts_at: isoOffsetDays(-5, 4, 30),
      ends_at: isoOffsetDays(-5, 6, 0),
      status: 'COMPLETED',
      special_instructions: 'Regular winter coat care.',
      base_price_snapshot_paise: 120000,
      variant_price_snapshot_paise: 60000,
    },
    {
      id: DEMO_IDS.booking6,
      customer_id: DEMO_IDS.customerRohanUser,
      pet: { id: DEMO_IDS.petLuna, name: 'Luna' },
      service: {
        id: DEMO_IDS.svcExpressBath,
        name: 'Express Bath & Nail Trim',
        category: 'GROOMING',
      },
      variant: { id: DEMO_IDS.varExpressStd, name: 'Standard' },
      location: { id: DEMO_IDS.locMumbai, name: 'Mumbai Bandra' },
      staff: null,
      booking_type: 'APPOINTMENT',
      starts_at: isoOffsetDays(1, 6, 0),
      ends_at: isoOffsetDays(1, 6, 45),
      status: 'REQUESTED',
      special_instructions: 'Please assign gentle groomer.',
      base_price_snapshot_paise: 65000,
      variant_price_snapshot_paise: 0,
    },
  ]

  const invoices: InvoiceDetailRead[] = [
    {
      id: DEMO_IDS.invoice1,
      invoice_number: 'PW-2026-00001',
      booking_id: DEMO_IDS.booking4,
      subtotal_paise: 150000,
      discount_paise: 0,
      tax_paise: 0,
      total_paise: 150000,
      amount_paid_paise: 50000,
      outstanding_paise: 100000,
      status: 'PARTIALLY_PAID',
      due_at: isoOffsetDays(5, 0, 0),
      items: [
        {
          id: 'aaaa1111-1111-4111-8111-111111111101',
          description: 'Wellness & Preventive Checkup (Base)',
          item_type: 'SERVICE',
          quantity: 1,
          unit_price_paise: 150000,
          line_total_paise: 150000,
        },
      ],
      payments: [
        {
          id: 'bbbb1111-1111-4111-8111-111111111101',
          invoice_id: DEMO_IDS.invoice1,
          amount_paise: 50000,
          method: 'UPI',
          reference: 'UPI-PW-2026-901',
          status: 'RECORDED',
          received_at: isoOffsetDays(-2, 7, 10),
          recorded_by: DEMO_IDS.staffMeeraUser,
        },
      ],
    },
    {
      id: DEMO_IDS.invoice2,
      invoice_number: 'PW-2026-00002',
      booking_id: DEMO_IDS.booking5,
      subtotal_paise: 180000,
      discount_paise: 0,
      tax_paise: 0,
      total_paise: 180000,
      amount_paid_paise: 180000,
      outstanding_paise: 0,
      status: 'PAID',
      due_at: isoOffsetDays(-1, 0, 0),
      items: [
        {
          id: 'aaaa1111-1111-4111-8111-111111111102',
          description: 'Full Spa Grooming (Base)',
          item_type: 'SERVICE',
          quantity: 1,
          unit_price_paise: 120000,
          line_total_paise: 120000,
        },
        {
          id: 'aaaa1111-1111-4111-8111-111111111103',
          description: 'Variant: Large breed',
          item_type: 'VARIANT',
          quantity: 1,
          unit_price_paise: 60000,
          line_total_paise: 60000,
        },
      ],
      payments: [
        {
          id: 'bbbb1111-1111-4111-8111-111111111102',
          invoice_id: DEMO_IDS.invoice2,
          amount_paise: 180000,
          method: 'CARD',
          reference: 'CARD-VISA-4821',
          status: 'RECORDED',
          received_at: isoOffsetDays(-5, 6, 15),
          recorded_by: DEMO_IDS.staffAaravUser,
        },
      ],
    },
  ]

  return {
    users,
    staffProfiles,
    locations,
    services,
    pets,
    vaccinations,
    bookings,
    invoices,
    invoiceSeq: 3,
    activeMembershipsCount: 14,
  }
}
