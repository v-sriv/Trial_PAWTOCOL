# PAWTOCOL — API Contract Agreement

> **Contract version:** v1 (hackathon baseline)
> **Base path:** `/api/v1`
> **Transport:** HTTPS in deployment; JSON request/response unless stated.
> **Interactive reference:** FastAPI OpenAPI `/docs` must match this document.
> This is the shared agreement between frontend and backend. Do not change payload shapes unilaterally.

## Implementation note (backend)

This contract is implemented with FastAPI and SQLModel. SQLModel `table=True` classes are persistence models; request/response payloads use explicit API schemas (SQLModel non-table classes or Pydantic models). Endpoint responses must follow the DTOs and examples in this document, not expose database table models. Alembic owns database schema versioning.

## 1. Global conventions

### Authentication
Protected endpoints use:

```http
Authorization: Bearer <access_token>
```

JWT claims:
- `sub`: user UUID
- `role`: `ADMIN | STAFF | CUSTOMER`
- `iat`, `exp`

### Standard success behavior
- `200 OK`: successful read/update/action.
- `201 Created`: resource created.
- `204 No Content`: successful delete/deactivation where no body is returned.

### Standard error envelope

```json
{
  "error": {
    "code": "BOOKING_CONFLICT",
    "message": "The selected staff member is unavailable for this time slot.",
    "details": [
      { "field": "starts_at", "issue": "overlaps_existing_booking" }
    ]
  }
}
```

Validation errors should use the same envelope. Never expose stack traces or SQL details.

### Pagination
List endpoints accept:
- `page`: integer, default `1`, minimum `1`.
- `page_size`: integer, default `20`, maximum `100`.

Response:

```json
{
  "items": [],
  "page": 1,
  "page_size": 20,
  "total": 0,
  "pages": 0
}
```

### Common formats
- IDs: UUID strings.
- Dates: `YYYY-MM-DD`.
- Timestamps: ISO 8601 with timezone, normalized to UTC.
- Money: integer paise, e.g. `99900` means ₹999.00.
- Enum strings: uppercase snake case.
- All request bodies reject unknown/invalid enum values.

## 2. Role matrix

| Resource/action | CUSTOMER | STAFF | ADMIN |
|---|---:|---:|---:|
| Register/login | Yes | Login only | Login only |
| Read/update own profile | Yes | Yes | Yes |
| Manage own pets | Yes | No (operational read only) | Yes |
| Read assigned bookings | No | Yes | Yes |
| Create customer booking | Yes | Optional on behalf if explicitly supported | Yes |
| Change booking status | No | Assigned bookings | Yes |
| Manage services/variants/locations | No | No | Yes |
| Manage staff | No | No | Yes |
| Record vaccination/care notes | No | Authorized staff | Yes |
| View own invoices/payments | Yes | Operationally relevant | Yes |
| Record payment | No (demo manual flow may be enabled by policy) | Yes | Yes |
| View admin dashboard | No | Staff-specific view only | Yes |

Customer ownership is always derived from the JWT identity. Do not accept arbitrary `customer_id` for customer-scoped actions.

## 3. Canonical DTOs

### User

```json
{
  "id": "uuid",
  "full_name": "Sarah",
  "email": "sarah@example.com",
  "phone": "+91XXXXXXXXXX",
  "role": "CUSTOMER",
  "is_active": true
}
```

### Pet

```json
{
  "id": "uuid",
  "owner_id": "uuid",
  "name": "Bruno",
  "species": "DOG",
  "breed": "Golden Retriever",
  "date_of_birth": "2023-01-10",
  "weight_kg": 28.5,
  "allergies": "Chicken",
  "medical_conditions": null,
  "notes": null
}
```

### Service

```json
{
  "id": "uuid",
  "name": "Grooming",
  "category": "GROOMING",
  "description": "Bath, trim and nail care",
  "base_price_paise": 120000,
  "duration_minutes": 90,
  "is_active": true,
  "locations": [{ "id": "uuid", "name": "Pune Central" }],
  "variants": [
    { "id": "uuid", "name": "Large breed", "additional_price_paise": 60000, "duration_delta_minutes": 0 }
  ]
}
```

### Booking

```json
{
  "id": "uuid",
  "customer_id": "uuid",
  "pet": { "id": "uuid", "name": "Bruno" },
  "service": { "id": "uuid", "name": "Grooming", "category": "GROOMING" },
  "variant": { "id": "uuid", "name": "Large breed" },
  "location": { "id": "uuid", "name": "Pune Central" },
  "staff": { "id": "uuid", "full_name": "Aarav" },
  "booking_type": "APPOINTMENT",
  "starts_at": "2026-12-26T09:00:00Z",
  "ends_at": "2026-12-26T10:30:00Z",
  "status": "REQUESTED",
  "special_instructions": "Handle gently",
  "base_price_snapshot_paise": 120000,
  "variant_price_snapshot_paise": 60000
}
```

### Invoice

```json
{
  "id": "uuid",
  "invoice_number": "PW-2026-00001",
  "booking_id": "uuid",
  "subtotal_paise": 180000,
  "discount_paise": 0,
  "tax_paise": 0,
  "total_paise": 180000,
  "amount_paid_paise": 50000,
  "outstanding_paise": 130000,
  "status": "PARTIALLY_PAID",
  "due_at": "2026-12-30T00:00:00Z"
}
```

## 4. Authentication endpoints

### `POST /auth/register`
Public. Creates a CUSTOMER only.

Request:
```json
{
  "full_name": "Sarah",
  "email": "sarah@example.com",
  "password": "StrongPassword123!",
  "phone": "+91XXXXXXXXXX"
}
```
Response `201`:
```json
{
  "user": { "id": "uuid", "full_name": "Sarah", "email": "sarah@example.com", "role": "CUSTOMER" },
  "access_token": "jwt",
  "token_type": "bearer",
  "expires_in": 3600
}
```
Errors: `409 EMAIL_ALREADY_EXISTS`, `422 VALIDATION_ERROR`.

### `POST /auth/login`
Request: `{ "email": "sarah@example.com", "password": "..." }`
Response `200`: same token envelope as registration.
Errors: `401 INVALID_CREDENTIALS`, `403 ACCOUNT_INACTIVE`.

### `GET /auth/me`
Authenticated. Returns current User DTO.

## 5. Pets and vaccination endpoints

### `GET /pets`
CUSTOMER: own pets only. ADMIN: all pets with optional filters. STAFF: forbidden unless operational context is provided.

### `POST /pets`
CUSTOMER. Request fields: `name`, `species`, optional `breed`, `date_of_birth`, `sex`, `weight_kg`, `allergies`, `medical_conditions`, `notes`. Owner is derived from token. Returns Pet DTO (`201`).

### `GET /pets/{pet_id}` / `PATCH /pets/{pet_id}`
Owner or ADMIN; authorized staff may read for assigned booking. Return Pet DTO.

### `GET /pets/{pet_id}/vaccinations`
Owner, ADMIN or authorized staff. Returns list of vaccination DTOs.

### `POST /pets/{pet_id}/vaccinations`
STAFF/ADMIN. Request:
```json
{
  "vaccination_name": "Rabies",
  "administered_on": "2026-10-01",
  "next_due_on": "2027-10-01",
  "veterinarian_notes": "Booster administered"
}
```
Returns created record (`201`).

### `GET /vaccinations/due?from=YYYY-MM-DD&to=YYYY-MM-DD`
ADMIN/authorized STAFF. Paginated list of due/overdue vaccination records.

## 6. Catalogue and locations

### `GET /services`
Public or authenticated read. Filters: `category`, `location_id`, `page`, `page_size`. Returns paginated Service DTOs; customer view includes active services only.

### `POST /services`, `PATCH /services/{id}`
ADMIN. Create/update service.

### `POST /services/{id}/variants`, `PATCH /service-variants/{id}`
ADMIN. Variant must belong to the service.

### `GET /locations`
Returns active locations.

### `POST /locations`, `PATCH /locations/{id}`
ADMIN.

### `GET /staff`
ADMIN. Optional `location_id`, `service_category`, `is_available`, pagination. Returns safe staff profile DTOs; never return hashes or credentials.

### `POST /staff`
ADMIN. Creates staff login/profile. Request includes `full_name`, `email`, temporary `password`, optional phone/title/service categories. Role is set server-side to STAFF.

## 7. Booking endpoints

### `GET /bookings`
- CUSTOMER: own bookings.
- STAFF: assigned bookings.
- ADMIN: all bookings.
Filters: `status`, `category`, `location_id`, `staff_id` (ADMIN), `from`, `to`, pagination.

### `POST /bookings`
CUSTOMER or ADMIN. Customer request:
```json
{
  "pet_id": "uuid",
  "service_id": "uuid",
  "variant_id": "uuid",
  "location_id": "uuid",
  "starts_at": "2026-12-26T09:00:00Z",
  "booking_type": "APPOINTMENT",
  "special_instructions": "Handle gently",
  "promotion_code": null
}
```
Do not accept customer ID, price, duration, invoice status or arbitrary staff ID from a customer. Backend validates pet ownership, service/variant/location, calculates end time and price, and assigns staff or leaves unassigned for admin/staff assignment. Response `201` Booking DTO.

Errors: `404 PET_NOT_FOUND`, `409 BOOKING_CONFLICT`, `422 SERVICE_UNAVAILABLE`, `422 INVALID_VARIANT`, `422 VACCINATION_REQUIREMENT_NOT_MET` where applicable.

### `GET /bookings/{booking_id}`
Owner, assigned staff or ADMIN.

### `PATCH /bookings/{booking_id}/status`
STAFF (assigned) or ADMIN. Request:
```json
{ "status": "CONFIRMED", "note": null }
```
Allowed transitions:
- `REQUESTED` → `CONFIRMED | REJECTED | CANCELLED`
- `CONFIRMED` → `IN_PROGRESS | CANCELLED | NO_SHOW`
- `IN_PROGRESS` → `COMPLETED`
- terminal states cannot be reopened through this endpoint.

Invalid transitions return `409 INVALID_STATUS_TRANSITION`.

### `PATCH /bookings/{booking_id}/reschedule`
STAFF/ADMIN. Request `{ "starts_at": "2026-12-26T11:00:00Z" }`. Recalculate end time, recheck availability, and commit atomically.

### `POST /bookings/{booking_id}/assign-staff`
STAFF/ADMIN policy: ADMIN recommended for assignment. Request `{ "staff_id": "uuid" }`. Verify capability and availability.

## 8. Daycare endpoints

### `POST /bookings/{booking_id}/check-in`
Assigned STAFF or ADMIN. No request body required.
- Booking must be a daycare booking in `CONFIRMED` state.
- Vaccination requirements must pass.
- Store `checked_in_at`; set status `IN_PROGRESS`.
- If blocked, return `422 VACCINATION_REQUIREMENT_NOT_MET` with structured `details`.

### `POST /bookings/{booking_id}/check-out`
Assigned STAFF or ADMIN. Request `{ "checked_out_at": null }`; server uses current time if omitted.
- Must already be checked in.
- Store checkout time.
- Calculate extra charge according to configured policy.
- Mark completed and trigger invoice creation/update.

## 9. Membership endpoints (stretch)

### `GET /membership-plans`
List active plans.

### `POST /membership-plans`, `PATCH /membership-plans/{id}`
ADMIN. Plan and included credits.

### `POST /memberships`
CUSTOMER. Request `{ "plan_id": "uuid", "pet_ids": ["uuid"] }`.
- Customer is derived from token.
- Validate pet ownership and plan pet limit.
- Create membership and credit balances.
- In hackathon MVP, purchase may be marked paid only after a recorded payment; do not simulate automatic recurring billing.

### `GET /memberships`
CUSTOMER sees own; ADMIN sees all. STAFF access only when operationally needed.

## 10. Invoices and payments

### `GET /invoices`
CUSTOMER: own invoices. STAFF: operationally relevant invoices. ADMIN: all. Filters: `status`, `overdue`, `from`, `to`, pagination.

### `GET /invoices/{invoice_id}`
Authorized owner/staff/admin. Include items and payments.

### `POST /invoices/{invoice_id}/payments`
STAFF/ADMIN (customer self-payment endpoint can be added separately). Request:
```json
{
  "amount_paise": 50000,
  "method": "UPI",
  "reference": "UPI-DEMO-123"
}
```
- Amount must be > 0 and <= outstanding.
- Payment record and invoice balance/status update in one transaction.
- Returns updated invoice and created payment.
- Errors: `409 INVOICE_ALREADY_PAID`, `422 PAYMENT_EXCEEDS_BALANCE`.

### Invoice generation
System action when a billable booking completes. Must be idempotent: one invoice per booking (`booking_id` unique). Backend snapshots all charges and discount/tax calculations.

## 11. Promotions (stretch)

### `GET /promotions`
ADMIN sees all; customers may see currently active eligible offers.

### `POST /promotions`, `PATCH /promotions/{id}`
ADMIN.

Booking/checkout accepts `promotion_code`; backend validates dates, usage limits, customer eligibility, minimum spend and applicable category. The client must never calculate or dictate the discount amount.

## 12. Admin dashboard

### `GET /dashboard/summary`
ADMIN. Query filters: `from`, `to`, `category`, optional `location_id`.

Response:
```json
{
  "registered_customers": 120,
  "registered_pets": 185,
  "todays_bookings": 14,
  "active_memberships": 32,
  "revenue_paise": 4850000,
  "outstanding_paise": 620000,
  "vaccinations_due": 8
}
```

### `GET /dashboard/staff-utilisation`
ADMIN. Same date/category/location filters. Response:
```json
{
  "items": [
    { "staff_id": "uuid", "staff_name": "Aarav", "assigned_bookings": 18, "completed_bookings": 12, "booked_minutes": 960 }
  ]
}
```

Revenue definition must be explicit: for the hackathon, `revenue_paise` means successful/recorded payments received in the selected period, not invoice value created. Outstanding is the sum of positive invoice balances for non-void invoices.

## 13. Error codes to standardize

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `BAD_REQUEST` | malformed business request |
| 401 | `UNAUTHENTICATED` / `INVALID_CREDENTIALS` | missing/invalid auth |
| 403 | `FORBIDDEN` | role or ownership access denied |
| 404 | `RESOURCE_NOT_FOUND` | resource absent or not visible |
| 409 | `EMAIL_ALREADY_EXISTS` | duplicate email |
| 409 | `BOOKING_CONFLICT` | overlapping booking |
| 409 | `INVALID_STATUS_TRANSITION` | illegal state change |
| 409 | `INVOICE_ALREADY_PAID` | no balance remains |
| 422 | `VALIDATION_ERROR` | field validation failed |
| 422 | `VACCINATION_REQUIREMENT_NOT_MET` | daycare eligibility failed |
| 422 | `PAYMENT_EXCEEDS_BALANCE` | payment too large |
| 500 | `INTERNAL_ERROR` | generic unexpected server failure |

## 14. Contract freeze checklist

- [ ] IDs are UUID strings everywhere.
- [ ] All money fields are integer paise.
- [ ] Timestamps include timezone and are UTC.
- [ ] Pagination envelope is consistent.
- [ ] Error envelope is consistent.
- [ ] Role matrix is implemented on backend.
- [ ] Customer ID is derived from JWT for customer actions.
- [ ] Booking duration and price are calculated server-side.
- [ ] Booking status transitions are validated server-side.
- [ ] Invoice totals and payment balance are calculated server-side.
- [ ] FastAPI OpenAPI output matches this contract.
