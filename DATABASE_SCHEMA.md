# PAWTOCOL — Database Schema Agreement

> PostgreSQL is the source of truth. This document defines the initial logical schema for the hackathon MVP.
> Use UUID primary keys, UTC timestamps, integer paise for money, foreign keys and explicit status values.

## Implementation mapping

Implement this logical schema using **SQLModel table models** (`SQLModel` classes declared with `table=True`). Use explicit foreign keys, indexes, constraints and relationships where supported. Keep API request/response DTOs in the backend `schemas/` package; do not treat the database table classes as public API response objects. Use Alembic to generate and maintain versioned migrations from `SQLModel.metadata`. The first migration must be reviewed and committed before deployment.

The schema in this document is the source of truth for table structure. Do not independently invent columns or rename entities while generating models; raise a contract change if an implementation issue requires a change.

## 1. Conventions

- Primary keys: `UUID`.
- Timestamps: `TIMESTAMPTZ`, stored in UTC.
- Money: `BIGINT` integer paise (`*_paise`). Example: ₹999.00 = `99900`.
- Percentage: numeric basis points or `NUMERIC(5,2)`; use one representation consistently. Recommended: `discount_percent` as `NUMERIC(5,2)`.
- Emails: normalized to lowercase; unique constraint.
- Use `created_at`, `updated_at` on mutable business tables.
- Use `is_active` for catalogue availability; do not delete referenced records.
- All FK columns should be indexed where used for joins/filtering.
- Use Alembic migrations; do not rely on `create_all()` in deployed environments.

## 2. Entity relationship overview

```mermaid
erDiagram
  USERS ||--o{ PETS : owns
  USERS ||--o| STAFF_PROFILES : has
  PETS ||--o{ VACCINATIONS : has
  USERS ||--o{ MEMBERSHIPS : purchases
  MEMBERSHIP_PLANS ||--o{ MEMBERSHIPS : selected_as
  MEMBERSHIPS ||--o{ MEMBERSHIP_PETS : covers
  PETS ||--o{ MEMBERSHIP_PETS : covered_by
  LOCATIONS ||--o{ SERVICES : offers
  SERVICES ||--o{ SERVICE_VARIANTS : has
  USERS ||--o{ BOOKINGS : customer
  PETS ||--o{ BOOKINGS : booked_for
  SERVICES ||--o{ BOOKINGS : requested
  SERVICE_VARIANTS ||--o{ BOOKINGS : selected
  LOCATIONS ||--o{ BOOKINGS : at
  USERS ||--o{ BOOKINGS : assigned_staff
  BOOKINGS ||--o| INVOICES : billed_by
  INVOICES ||--o{ INVOICE_ITEMS : contains
  INVOICES ||--o{ PAYMENTS : paid_by
  PROMOTIONS ||--o{ PROMOTION_REDEMPTIONS : redeemed
  USERS ||--o{ PROMOTION_REDEMPTIONS : uses
```

## 3. Tables

### `users`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| full_name | VARCHAR(120) | NOT NULL |
| email | VARCHAR(255) | NOT NULL, UNIQUE, lowercase |
| password_hash | TEXT | NOT NULL |
| role | ENUM | `ADMIN`, `STAFF`, `CUSTOMER` |
| phone | VARCHAR(20) | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL |

A user has one role in the hackathon MVP. Do not accept `role` from public customer registration; force `CUSTOMER`.

### `staff_profiles`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK users.id, UNIQUE |
| title | VARCHAR(100) | nullable |
| service_categories | TEXT[] | optional capability tags |
| is_available | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

Only users with role `STAFF` should have a staff profile.

### `pets`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| owner_id | UUID | FK users.id, NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| species | VARCHAR(40) | NOT NULL (`DOG`, `CAT`, other if needed) |
| breed | VARCHAR(100) | nullable |
| date_of_birth | DATE | nullable |
| sex | VARCHAR(20) | nullable |
| weight_kg | NUMERIC(6,2) | nullable |
| allergies | TEXT | nullable |
| medical_conditions | TEXT | nullable |
| notes | TEXT | nullable |
| is_active | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

### `vaccinations`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| pet_id | UUID | FK pets.id, NOT NULL |
| vaccination_name | VARCHAR(120) | NOT NULL |
| administered_on | DATE | nullable until completed |
| next_due_on | DATE | nullable |
| status | ENUM | `COMPLETED`, `DUE_SOON`, `OVERDUE` (prefer derive due state from dates; persist completion state) |
| veterinarian_notes | TEXT | nullable |
| recorded_by | UUID | FK users.id |
| created_at / updated_at | TIMESTAMPTZ | |

**Important:** `DUE_SOON` and `OVERDUE` should normally be computed from `next_due_on` and the current date, not stored as permanent states. `COMPLETED` represents an administered dose. Maintain a configurable required-vaccination list per service/location if time permits; MVP may use a clearly documented required list.

### `locations`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(120) | NOT NULL |
| address | TEXT | NOT NULL |
| city | VARCHAR(100) | NOT NULL |
| timezone | VARCHAR(64) | NOT NULL DEFAULT `Asia/Kolkata` |
| is_active | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

### `services`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(120) | NOT NULL |
| category | ENUM | `GROOMING`, `DAYCARE`, `WELLNESS` |
| description | TEXT | nullable |
| base_price_paise | BIGINT | NOT NULL CHECK >= 0 |
| duration_minutes | INTEGER | NOT NULL CHECK > 0 |
| is_active | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

### `service_locations`
| Column | Type | Rules |
|---|---|---|
| service_id | UUID | FK services.id |
| location_id | UUID | FK locations.id |
| | | Composite PK(service_id, location_id) |

### `service_variants`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| service_id | UUID | FK services.id, NOT NULL |
| name | VARCHAR(100) | NOT NULL |
| additional_price_paise | BIGINT | NOT NULL DEFAULT 0, CHECK >= 0 |
| duration_delta_minutes | INTEGER | NOT NULL DEFAULT 0 |
| is_active | BOOLEAN | DEFAULT true |
| | | UNIQUE(service_id, name) |

### `membership_plans`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(100) | NOT NULL |
| description | TEXT | nullable |
| price_paise | BIGINT | NOT NULL CHECK >= 0 |
| billing_frequency | ENUM | `MONTHLY`, `QUARTERLY`, `YEARLY`, `ONE_TIME` |
| validity_days | INTEGER | NOT NULL CHECK > 0 |
| max_pets | INTEGER | NOT NULL CHECK > 0 |
| can_pause | BOOLEAN | DEFAULT false |
| auto_renew_allowed | BOOLEAN | DEFAULT false |
| early_cancel_allowed | BOOLEAN | DEFAULT false |
| is_active | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

### `membership_plan_credits`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| plan_id | UUID | FK membership_plans.id |
| service_category | ENUM | `GROOMING`, `DAYCARE`, `WELLNESS` |
| credits | INTEGER | NOT NULL CHECK >= 0; use `-1` only if explicitly defining unlimited |
| | | UNIQUE(plan_id, service_category) |

### `memberships`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| customer_id | UUID | FK users.id |
| plan_id | UUID | FK membership_plans.id |
| starts_at | TIMESTAMPTZ | NOT NULL |
| expires_at | TIMESTAMPTZ | NOT NULL |
| renewal_at | TIMESTAMPTZ | nullable |
| status | ENUM | `PENDING`, `ACTIVE`, `PAUSED`, `EXPIRED`, `CANCELLED` |
| auto_renew | BOOLEAN | DEFAULT false |
| created_at / updated_at | TIMESTAMPTZ | |

### `membership_pets`
| Column | Type | Rules |
|---|---|---|
| membership_id | UUID | FK memberships.id |
| pet_id | UUID | FK pets.id |
| | | Composite PK(membership_id, pet_id) |

Application rule: pet owner must equal membership customer; count must not exceed plan `max_pets`.

### `membership_credit_balances`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| membership_id | UUID | FK memberships.id |
| service_category | ENUM | category |
| total_credits | INTEGER | NOT NULL |
| remaining_credits | INTEGER | NOT NULL CHECK >= 0 |
| | | UNIQUE(membership_id, service_category) |

For unlimited credits, use a documented sentinel (`-1`) consistently; do not mix null, zero and -1 semantics. A ledger is more robust but not required for the MVP.

### `bookings`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| customer_id | UUID | FK users.id |
| pet_id | UUID | FK pets.id |
| service_id | UUID | FK services.id |
| variant_id | UUID | FK service_variants.id, nullable |
| location_id | UUID | FK locations.id |
| staff_id | UUID | FK users.id, nullable until assigned |
| membership_id | UUID | FK memberships.id, nullable |
| booking_type | ENUM | `APPOINTMENT`, `DAYCARE_HOURLY`, `DAYCARE_HALF_DAY`, `DAYCARE_FULL_DAY` |
| starts_at / ends_at | TIMESTAMPTZ | NOT NULL, ends_at > starts_at |
| checked_in_at / checked_out_at | TIMESTAMPTZ | nullable |
| status | ENUM | `REQUESTED`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `REJECTED`, `NO_SHOW` |
| special_instructions | TEXT | nullable |
| base_price_snapshot_paise | BIGINT | NOT NULL |
| variant_price_snapshot_paise | BIGINT | NOT NULL DEFAULT 0 |
| created_at / updated_at | TIMESTAMPTZ | |

Rules:
- `customer_id` must own `pet_id`.
- `variant_id` must belong to `service_id`.
- selected service must be active at the selected location.
- active booking states for conflict checks: `CONFIRMED`, `IN_PROGRESS`; optionally include `REQUESTED` if requests reserve a slot.
- reject overlapping intervals for same staff and same pet.
- use half-open time ranges `[starts_at, ends_at)` so adjacent bookings are allowed.
- for PostgreSQL, consider `btree_gist` + exclusion constraint on `(staff_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)` for active states. If partial exclusion constraints are too complex, lock/check in a transaction and test concurrency.

### `invoices`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| booking_id | UUID | FK bookings.id, UNIQUE |
| customer_id | UUID | FK users.id |
| invoice_number | VARCHAR(40) | UNIQUE, NOT NULL |
| subtotal_paise | BIGINT | NOT NULL |
| discount_paise | BIGINT | NOT NULL DEFAULT 0 |
| tax_paise | BIGINT | NOT NULL DEFAULT 0 |
| total_paise | BIGINT | NOT NULL |
| amount_paid_paise | BIGINT | NOT NULL DEFAULT 0 |
| status | ENUM | `DRAFT`, `CONFIRMED`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `VOID` |
| due_at | TIMESTAMPTZ | nullable |
| created_at / updated_at | TIMESTAMPTZ | |

`OUTSTANDING = total_paise - amount_paid_paise`. Status should be recalculated by backend. Overdue is a time-derived condition when outstanding > 0 and due_at < now; it may be represented as a computed filter rather than persisted status.

### `invoice_items`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| invoice_id | UUID | FK invoices.id |
| description | VARCHAR(255) | NOT NULL |
| item_type | VARCHAR(40) | e.g. `SERVICE`, `VARIANT`, `DAYCARE_EXTRA`, `DISCOUNT`, `TAX` |
| quantity | NUMERIC(8,2) | NOT NULL DEFAULT 1 |
| unit_price_paise | BIGINT | NOT NULL |
| line_total_paise | BIGINT | NOT NULL |

Store price snapshots so historical invoices do not change when catalogue prices change.

### `payments`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| invoice_id | UUID | FK invoices.id |
| amount_paise | BIGINT | NOT NULL CHECK > 0 |
| method | ENUM | `UPI`, `CASH`, `CARD`, `BANK_TRANSFER` |
| reference | VARCHAR(120) | nullable |
| status | ENUM | `RECORDED`, `FAILED`, `REFUNDED` |
| received_at | TIMESTAMPTZ | NOT NULL |
| recorded_by | UUID | FK users.id |
| idempotency_key | VARCHAR(100) | nullable, UNIQUE |

Only successful/recorded payments count toward `amount_paid_paise`. A payment cannot exceed outstanding balance in the MVP.

### `promotions`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(40) | UNIQUE |
| name | VARCHAR(120) | NOT NULL |
| discount_type | ENUM | `PERCENT`, `FIXED` |
| value | NUMERIC(10,2) | NOT NULL |
| min_purchase_paise | BIGINT | NOT NULL DEFAULT 0 |
| max_discount_paise | BIGINT | nullable |
| applies_to | TEXT[] | service categories and/or `MEMBERSHIP` |
| starts_at / expires_at | TIMESTAMPTZ | NOT NULL |
| usage_limit | INTEGER | nullable |
| per_customer_limit | INTEGER | nullable |
| is_active | BOOLEAN | DEFAULT true |
| created_at / updated_at | TIMESTAMPTZ | |

### `promotion_redemptions`
| Column | Type | Rules |
|---|---|---|
| id | UUID | PK |
| promotion_id | UUID | FK promotions.id |
| customer_id | UUID | FK users.id |
| booking_id | UUID | FK bookings.id, nullable |
| invoice_id | UUID | FK invoices.id, nullable |
| discount_paise | BIGINT | NOT NULL |
| redeemed_at | TIMESTAMPTZ | NOT NULL |
| | | Add uniqueness/idempotency rule appropriate to per-customer limits |

## 4. Important indexes

At minimum:
- `users(email)` unique.
- `pets(owner_id)`.
- `vaccinations(pet_id, next_due_on)`.
- `services(category, is_active)`.
- `service_variants(service_id, is_active)`.
- `bookings(customer_id, starts_at)`.
- `bookings(pet_id, starts_at, ends_at)`.
- `bookings(staff_id, starts_at, ends_at, status)`.
- `bookings(location_id, starts_at, status)`.
- `memberships(customer_id, status, expires_at)`.
- `invoices(customer_id, status, due_at)`.
- `payments(invoice_id, status)`.

## 5. Important implementation decisions

### Booking overlap
Two intervals overlap when `existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`. Exclude terminal states (`CANCELLED`, `REJECTED`, `NO_SHOW`, `COMPLETED`). A database exclusion constraint is stronger than an application-only check.

### Vaccination gate
Define required vaccination names per daycare policy. At check-in, for each required vaccination, find a completed record whose next due date is null or not earlier than the check-in date (business policy may require a due date; make the policy explicit). Missing or expired records block check-in. Return a structured validation error naming the missing/expired requirement, without exposing another customer's data.

### Membership credits
On booking completion or redemption (team must choose one point and use it consistently), deduct credits inside a transaction. Recommended MVP: reserve/consume credit when booking is confirmed; restore on cancellation before service, and never deduct twice. If membership is not implemented, leave `membership_id` null and bill normally.

### Invoice arithmetic
`subtotal = sum(line_total)`; apply discount; calculate tax on the agreed taxable base; `total = subtotal - discount + tax`. Use integer rounding rules. Backend is authoritative. The hackathon can use a fixed configurable tax rate; do not hardcode tax assumptions in multiple places.

### Deletion
Prefer `is_active=false` or status changes. Preserve bookings, invoices, payments and medical history.

## 6. MVP versus stretch schema

MVP tables: `users`, `pets`, `vaccinations`, `locations`, `services`, `service_locations`, `service_variants`, `staff_profiles`, `bookings`, `invoices`, `invoice_items`, `payments`.

Stretch tables: `membership_plans`, `membership_plan_credits`, `memberships`, `membership_pets`, `membership_credit_balances`, `promotions`, `promotion_redemptions`.

Create stretch tables only after the core migration and vertical slice work.
