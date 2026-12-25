# PAWTOCOL — Agent & Engineering Rules

> **Purpose:** Shared operating instructions for every human developer and AI coding agent.
> **Companion specifications:** `DATABASE_SCHEMA.md`, `API_CONTRACT.md`, `PLAN.md`.
> **Rule:** If code and these documents disagree, stop and resolve the specification first. Do not silently invent a new contract.

## 1. Product definition

PAWTOCOL is a multi-location pet-care operations platform for grooming, daycare and wellness services. It supports three application roles:

- **ADMIN:** manages the business, catalogue, staff, locations, promotions and reporting.
- **STAFF:** manages assigned bookings, pet-care records, daycare attendance and operational invoices.
- **CUSTOMER:** manages their own account and pets, books services, purchases memberships and views invoices/payments.

A user has exactly one role in the initial hackathon version. A customer can own many pets. A membership belongs to a customer and can cover multiple pets up to its plan limit.

## 2. Non-negotiable workflow

Before parallel implementation starts:

1. Implement SQLModel table models, create the initial Alembic migration, and define/verify API request and response schemas against the API contract.
2. Create a shared `.env.example` and agree environment variable names.
3. Create backend health endpoint and frontend API client.
4. Create the API base URL and CORS origins.
5. Only then split frontend and backend implementation.

Any contract change requires:
- a change to the relevant Markdown specification;
- a short note in the team change log / pull request;
- coordinated updates to both frontend and backend;
- regenerated or updated examples/tests.

## 3. Architecture

### Frontend
- React + Vite + TypeScript.
- Tailwind CSS for styling.
- React Router for routes.
- TanStack Query (or an agreed equivalent) for server state, caching and invalidation.
- React Hook Form + Zod for forms and client-side validation.
- A single API client module; do not scatter raw `fetch()` calls throughout components.
- Store access token in memory where practical. Do not put long-lived secrets in local storage. For the hackathon, if persistence is required, use short-lived access tokens and document the trade-off.
- UI must enforce role-aware navigation, but backend authorization is the security boundary.

### Backend
- Python + FastAPI.
- SQLModel as the ORM and table-model layer (SQLModel is built on SQLAlchemy and Pydantic).
- Pydantic v2 / SQLModel non-table schemas for explicit API request and response DTOs.
- Alembic for versioned database migrations; do not use `create_all()` as the deployment migration strategy.
- PostgreSQL hosted on Neon.
- JWT bearer authentication.
- Password hashing with Argon2id via a maintained library.
- Business logic belongs in service/domain functions, not directly in route handlers.
- Use environment variables for secrets and connection strings.
- Do not expose SQLModel table models directly as API responses. Return explicit response schemas/DTOs.

### Deployment
- Frontend: Render Static Site.
- Backend: Render Web Service.
- Database: Neon PostgreSQL.
- Configure CORS with the deployed frontend origin, not `*` in production.
- Run migrations as a deliberate deploy/release step.
- `/health` should return a lightweight status without leaking credentials or database internals.
- Never commit `.env`, JWT secrets, database URLs, private keys or real customer data.

## 4. Repository layout

```text
pawtocol/
├── AGENT.md
├── PLAN.md
├── API_CONTRACT.md
├── DATABASE_SCHEMA.md
├── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/              # router, providers
│   │   ├── api/              # typed API client, DTOs
│   │   ├── components/       # shared UI
│   │   ├── features/         # auth, pets, bookings, etc.
│   │   ├── layouts/
│   │   └── pages/
│   └── ...
└── backend/
    ├── app/
    │   ├── api/v1/           # routers
    │   ├── core/             # config, security, dependencies
    │   ├── db/               # session, base
    │   ├── models/           # SQLModel table models
    │   ├── schemas/          # Pydantic DTOs
    │   ├── services/         # business rules
    │   └── main.py
    ├── alembic/
    ├── tests/
    └── ...
```

### Backend module responsibilities and model rules

- `models/`: define SQLModel classes with `table=True`, database columns, foreign keys, indexes and relationships. Keep one logical model per file or a small related group; export/import all table models so Alembic can see their metadata.
- `schemas/`: define API-facing inputs and outputs such as `UserCreate`, `UserRead`, `PetCreate`, `PetUpdate` and `BookingRead`. These may use `SQLModel` without `table=True` or Pydantic `BaseModel`. Do not return a table model just because its fields look convenient.
- `db/`: create the SQLAlchemy engine from settings and expose a request-scoped session dependency. Use the SQLModel `Session` API.
- `api/v1/endpoints/`: parse/validate requests, require auth/roles, call a service, and serialize the response using a response schema. Keep business rules out of route handlers.
- `services/`: implement booking availability, ownership checks, invoice arithmetic and other business rules. Use a clear transaction boundary for multi-step writes.
- `core/`: centralize settings, password hashing, token creation/verification and reusable authorization dependencies.
- `alembic/`: maintain migration history. `env.py` must import the model modules and use `SQLModel.metadata`; generate the initial revision after the agreed table models exist, inspect it, and commit it.

**Do not confuse the three layers:** SQLModel table models represent persisted rows; API schemas define what clients may send/receive; Alembic migrations describe how the database schema changes over time. They are related, but they are not interchangeable.

Example security separation: `UserCreate` accepts a plaintext password for registration; the service hashes it; the `User` table stores only `password_hash`; `UserRead` returns safe profile fields and never includes `password_hash`. A customer registration schema must not accept a role.

Keep the structure lean: do not add repository abstractions or a generic CRUD framework unless they genuinely reduce duplication. A service can query through the SQLModel session directly.

## 5. Coding rules

### All contributors
- Use clear names; avoid unexplained abbreviations.
- Keep functions small and responsibilities explicit.
- Handle loading, empty, success and error states in the UI.
- Validate at boundaries. Never trust frontend validation alone.
- Use UTC for stored timestamps; render in the user's local timezone.
- Store money as integer minor units (`amount_paise`) or PostgreSQL `NUMERIC`, never floating point. This project standard is integer paise.
- Use ISO 8601 timestamps in API payloads.
- Paginate list endpoints. Do not fetch all bookings/customers by default.
- Add indexes for common filters and foreign keys.
- Avoid N+1 query patterns on dashboards and list endpoints.
- Never return password hashes, JWTs, internal exception traces or secrets.

### Backend
- Route handlers: authentication/dependency checks, call service, return DTO.
- Services: business rules and transaction boundaries.
- SQLModel table models: persistence columns, constraints, foreign keys and relationships.
- API schemas: explicit `Create`, `Update`, and `Read` shapes where appropriate; exclude secrets and server-controlled fields.
- Use `HTTPException` or a consistent application exception handler.
- Use database transactions for booking confirmation, credit consumption and payment recording.
- Check ownership on every customer-scoped resource (`pet`, `booking`, `membership`, `invoice`).
- Enforce role authorization server-side.
- Use idempotency or duplicate checks for payment callbacks/records where feasible.

### Frontend
- Components must not contain business-critical pricing or authorization logic.
- Treat server response as authoritative for totals, discounts, membership credits and booking availability.
- Centralize token attachment and 401 handling in the API client.
- Do not assume a button being hidden means the operation is protected.
- Use stable IDs, not display names, for selections and relationships.
- Keep API DTOs aligned with `API_CONTRACT.md`.

## 6. Security and authorization rules

- Passwords are hashed; plaintext passwords are never stored or logged.
- JWT contains `sub` (user ID), `role`, `exp`, and `iat`; do not put sensitive pet/medical data in claims.
- Every protected endpoint requires a valid bearer token.
- ADMIN can manage all business records.
- STAFF can access operational records needed for their work; staff assignment/role scope must be checked.
- CUSTOMER can only access their own account, pets, bookings, memberships, invoices and payments.
- Customers cannot set their own role, invoice totals, payment status, staff assignment or booking status.
- Do not trust `customer_id` supplied by a customer request; derive it from the authenticated user.
- Medical and vaccination notes should be accessible only to the pet's owner and authorized staff/admin.
- Validate uploaded files if uploads are added; do not accept arbitrary executable files.

## 7. Critical business invariants

1. A pet must belong to the authenticated customer creating its booking.
2. A service must be active and offered at the selected location on the requested date.
3. A variant must belong to the selected service.
4. Staff must be active, qualified/eligible for the service and available for the entire time range.
5. Prevent overlapping active bookings for the same staff member. Also prevent incompatible overlapping bookings for the same pet.
6. A daycare check-in is blocked if any required vaccination is missing or overdue.
7. Membership credits cannot become negative. Credit deduction and booking completion must be transactional.
8. A membership can cover only the permitted number of pets.
9. Invoice totals are calculated by the backend from price snapshots, discounts, tax and additional charges.
10. Payment amount must be positive and cannot exceed the outstanding invoice balance.
11. Invoice status is derived from amounts paid versus total due; clients cannot set it directly.
12. Completed paid services must have an invoice. Avoid duplicate invoice creation on retries.
13. Promotion eligibility, validity, usage limits and applicability are validated on the server.
14. Cancelled/rejected bookings do not consume service credits. Define refund/reversal behavior before implementing paid cancellation.
15. Do not hard-delete records that are needed for financial or medical history; use status/soft deletion where appropriate.

## 8. Scope discipline

### Build first (MVP)
- Login/register and role-based access.
- Customer pet CRUD.
- Admin service, variant, location and staff setup.
- Booking creation, staff assignment/status updates and conflict prevention.
- Vaccination records and daycare check-in eligibility.
- Invoice generation and payment recording (manual payment methods).
- Basic admin dashboard.

### Implement only if core flows are stable
- Membership purchase and credit consumption.
- Simple percentage/fixed promotions.
- Vaccination due-soon dashboard.
- Staff utilisation report.

Use seeded/demo data for integrations that cannot be completed. Clearly label simulated behavior; never claim a real payment or notification occurred when it did not.

## 9. Testing and definition of done

A feature is done only when:
- its API request/response matches the contract;
- authorization and ownership checks exist;
- validation and error states are handled;
- relevant happy path and failure path are tested;
- frontend loading/empty/error states exist;
- no secrets or debug traces are exposed;
- the feature works against the deployed environment or a documented local setup.

Minimum smoke tests:
- register → login → create pet;
- admin creates service/variant/staff;
- customer books pet service;
- overlapping staff booking is rejected;
- staff completes booking → invoice exists;
- partial payment → invoice remains partially paid;
- final payment → invoice becomes paid;
- overdue/missing vaccination blocks daycare check-in;
- customer A cannot read customer B's pet or invoice;
- staff cannot access admin-only configuration.

## 10. Change log template

Append material contract decisions here:

| Date/time | File/section | Decision/change | Approved by |
|---|---|---|---|
| YYYY-MM-DD | API / DB / Agent | Describe the change | Team |

