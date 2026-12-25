# PAWTOCOL — Build Plan

> **Target:** 24-hour hackathon implementation.
> **Stack:** React + Vite + TypeScript + Tailwind; FastAPI + SQLModel + Pydantic schemas + Alembic + PostgreSQL; JWT; Docker; Neon; Render.
> **Execution model:** Frontend and backend can work in parallel only after the API and database contracts are agreed.

## 1. Product goal

Deliver a responsive pet-care management platform that demonstrates an end-to-end operational flow:

**Customer registers → adds pet → books service → staff manages booking → service is completed → invoice is generated → payment is recorded → admin sees operational metrics.**

The strongest demo is a working vertical slice, not ten disconnected screens.

## 2. Roles and primary journeys

| Role | Primary journey | Main screens |
|---|---|---|
| Customer | Register/login, manage pets, book, view membership/invoices | Dashboard, My Pets, Book Service, My Bookings, Billing |
| Staff | View assigned work, accept/reject, update status, check in/out daycare, add care notes | Staff Dashboard, Schedule, Booking Detail, Pet Record |
| Admin | Configure business, manage users/services, monitor revenue and workload | Admin Dashboard, Services, Staff, Locations, Bookings, Invoices, Reports |

## 3. Pre-cursors — must happen before parallel coding

### Gate 0: Contract agreement
- [ ] Confirm role names and permissions.
- [ ] Confirm canonical entity names and IDs.
- [ ] Review `DATABASE_SCHEMA.md` relationships and constraints.
- [ ] Review `API_CONTRACT.md` endpoint list and DTO examples.
- [ ] Agree money representation: integer paise.
- [ ] Agree timestamp convention: UTC ISO 8601.
- [ ] Agree API prefix: `/api/v1`.
- [ ] Agree pagination shape and standard error envelope.
- [ ] Agree booking and invoice state transitions.
- [ ] Agree SQLModel table-model ownership and API DTO naming.
- [ ] Freeze contracts for the first integration slice.

**Exit condition:** Both frontend and backend leads can independently explain the same request and response for login, pets, services, booking creation and booking status update.

### Gate 1: Shared scaffolding
- [ ] Create Git repository and branch policy.
- [ ] Create frontend and backend directories.
- [ ] Add `.env.example`; never commit real secrets.
- [ ] Backend: FastAPI app, CORS, `/health`, SQLModel engine/session, Alembic setup and initial migration.
- [ ] Frontend: Vite app, router, Tailwind, API client, auth context.
- [ ] Confirm Neon connection from backend.
- [ ] Confirm local frontend can call backend.
- [ ] Seed one admin, two staff, two customers, pets, locations and services.

**Exit condition:** Frontend can call `/health`; backend can connect to Neon; both applications start locally.

## 4. Parallel workstreams

### Workstream A — Backend
1. Scaffold backend package and settings; connect SQLModel session to Neon.
2. Define SQLModel table models from `DATABASE_SCHEMA.md`; create and inspect Alembic initial migration.
3. Define API request/response schemas from `API_CONTRACT.md`; implement auth, users and role dependencies.
4. Pets and vaccination records.
5. Services, variants, locations and staff.
6. Booking creation, availability and status transitions.
7. Daycare attendance and vaccination gate.
8. Invoice calculation and payment recording.
9. Memberships/promotions if time remains.
10. Dashboard aggregation and deployment.

### Workstream B — Frontend
1. App shell, routing and role-aware layouts.
2. Login/register and protected routes.
3. Customer pet list/create/edit.
4. Service catalogue and booking form.
5. Booking list/detail/status views.
6. Staff schedule and daycare attendance.
7. Invoice/payment views.
8. Admin dashboard and configuration screens.
9. Responsive polish and deployment.

### Workstream C — Integration / QA (can be shared)
- Maintain contract examples and seeded credentials.
- Verify every frontend API call against OpenAPI/contract.
- Run role/ownership tests.
- Test booking conflicts and vaccination restrictions.
- Prepare demo scenario and fallback screenshots/data.

## 5. Backend project structure

Use this as the agreed starting layout. Keep it small enough for an 8-hour build; `repositories/` and `utils/` are optional and should be omitted if they add ceremony without value.

```text
backend/
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── endpoints/       # auth, users, pets, services, bookings, daycare, billing
│   │       └── router.py        # include all v1 endpoint routers
│   ├── core/                    # settings, security, JWT, auth/role dependencies
│   ├── db/                      # engine, session dependency, DB initialization helpers
│   ├── models/                  # SQLModel table=True classes
│   ├── schemas/                 # API request/response DTOs
│   ├── services/                # business logic and transaction boundaries
│   ├── main.py                  # FastAPI app, CORS, middleware, root router, /health
│   └── __init__.py
├── alembic/
│   ├── versions/                # committed migration revisions
│   └── env.py                   # imports model modules and SQLModel.metadata
├── tests/                       # API, service, ownership and business-rule tests
├── alembic.ini
├── requirements.txt             # or pyproject.toml; choose one
├── Dockerfile
└── .env.example                 # keep real .env out of Git
```

**Layering rule:** SQLModel table models describe persisted data; `schemas/` describes the public API payloads; Alembic records schema changes. For example, `UserCreate` accepts a password, the service hashes it into `User.password_hash`, and `UserRead` exposes only safe profile fields. Use `SQLModel` without `table=True` or Pydantic `BaseModel` for DTOs as appropriate. Do not expose table models directly from endpoints.

**Migration rule:** after the table models are agreed, generate the initial Alembic revision, inspect the generated operations, commit it, and apply it to Neon. `SQLModel.metadata.create_all()` may be useful for a disposable local experiment, but it is not a substitute for versioned migrations.

## 6. Suggested 24-hour timeline

| Time | Backend focus | Frontend focus | Integration checkpoint |
|---|---|---|---|
| 00:00–00:45 | DB/API agreement, scaffolding | Review DTOs, app scaffold | Contract freeze |
| 00:45–01:30 | SQLModel tables, Alembic initial migration, seed | Router, layouts, API client | Health + DB connection + migrated schema |
| 01:30–03:00 | Auth, pets, services | Auth, pets, service catalogue | Register/login/pet flow |
| 03:00–04:30 | Booking rules, staff assignment | Booking form, booking lists | Create and view booking |
| 04:30–05:30 | Status updates, daycare gate | Staff workflow, attendance | Staff completes/updates |
| 05:30–06:30 | Invoice/payment, dashboard | Billing and admin dashboard | Complete → invoice → payment |
| 06:30–07:15 | Fixes, deployment config | Responsive polish, deployment | Staging smoke test |
| 07:15–08:00 | Bug fixes, demo data | Demo polish, fallback | Freeze features; rehearse |

If behind schedule, cut features in this order: automated reminders → promotions → membership pause/renewal → advanced reports. Do not cut auth/ownership checks, booking conflict prevention or payment arithmetic.

## 7. MVP acceptance criteria

### Authentication
- Unique email registration.
- Login returns access token and user profile.
- Protected routes reject missing/invalid/expired token.
- Role restrictions are enforced by backend.

### Pet management
- Customer can create, list and update their own pets.
- Another customer cannot access those pets.
- Pet profile supports species, breed, age/date of birth, allergies and medical notes.

### Service catalogue
- Admin can create/edit/deactivate services and variants.
- Customer sees only active services available at a location.
- Variant must belong to the selected service.

### Booking
- Customer can book one of their own pets.
- Booking stores a price snapshot and requested slot.
- Staff/admin can confirm, reject, reschedule and update status according to allowed transitions.
- Overlapping active bookings for the same staff are rejected.
- Same pet cannot have overlapping active bookings.
- Customer cannot assign arbitrary staff or force a booking status.

### Daycare
- Staff can check in and check out a pet.
- Missing/overdue mandatory vaccination blocks check-in.
- Actual check-in/out timestamps are stored.
- Extended stay charge can be represented as an additional invoice line.

### Billing
- Backend computes totals.
- Invoice generated once per completed billable booking.
- Partial payment is supported.
- Invoice status reflects amount due and amount paid.
- Payment method is recorded.

### Dashboard
- Admin sees customer count, pet count, today's bookings, active memberships (if implemented), revenue and outstanding balance.
- Date range filters work.
- Metrics are calculated from database records, not hardcoded.

## 8. API integration protocol

- Backend publishes FastAPI OpenAPI docs at `/docs` in development.
- Frontend uses the agreed `/api/v1` base URL and a single typed API client.
- For each endpoint, backend supplies one success example and one error example.
- Frontend does not invent fields when an endpoint is incomplete; use a mock adapter matching the contract and label it.
- Changes are announced before implementation, not after a breaking change lands.
- Keep a small `INTEGRATION_STATUS.md` or shared task board with: endpoint, backend status, frontend status, tested status.

## 9. Git and ownership

Suggested branches:
- `main`: stable/demo-ready.
- `backend/<feature>`: backend work.
- `frontend/<feature>`: frontend work.
- `integration/<feature>`: cross-stack fixes when needed.

Rules:
- Small commits with descriptive messages.
- Avoid multiple people editing the same schema/router/component simultaneously.
- One person owns merges and deploy coordination.
- No direct pushes to `main` during active development.
- Keep a known-good checkpoint before major integration.

## 10. Deployment checklist

### Neon
- [ ] Create PostgreSQL project and database.
- [ ] Copy pooled connection string for runtime if appropriate.
- [ ] Use a direct connection string for migration operations if required by the selected Neon setup.
- [ ] Configure SSL as required by Neon.
- [ ] Run committed Alembic migrations (`alembic upgrade head`); do not rely on `SQLModel.metadata.create_all()` in deployment.
- [ ] Seed demo data without real personal data.

### Render backend
- [ ] Build/start commands configured.
- [ ] `DATABASE_URL`, `JWT_SECRET_KEY`, token expiry and `CORS_ORIGINS` set as environment variables.
- [ ] Run migrations before serving traffic.
- [ ] `/health` succeeds.
- [ ] `/docs` availability set appropriately for demo/production.
- [ ] Logs do not expose secrets or personal medical details.

### Render frontend
- [ ] Build command and publish directory configured.
- [ ] `VITE_API_BASE_URL` points to deployed backend.
- [ ] SPA rewrite sends client routes to `index.html`.
- [ ] Backend CORS allows exact deployed frontend origin.
- [ ] Test login and a complete booking flow on deployed URLs.

## 11. Demo script

1. **Admin:** show dashboard, create or show Grooming service and a location.
2. **Customer:** log in, show Bruno's pet profile and vaccination record.
3. **Customer:** book grooming for Bruno and select a valid variant/location/slot.
4. **Staff:** confirm booking, move it to in-progress and complete it.
5. **Billing:** show generated invoice, record a partial UPI payment, then settle remaining balance.
6. **Admin:** show updated booking/revenue/outstanding metrics.
7. **Rule demonstration:** attempt daycare check-in for a pet with overdue mandatory vaccination; show the backend-driven rejection.

Use seeded demo accounts and deterministic data. Rehearse the exact flow on the deployed environment.

## 12. Final release gate

- [ ] Frontend and backend deployed.
- [ ] No critical console/server errors.
- [ ] Demo accounts work.
- [ ] Customer ownership isolation tested.
- [ ] Booking conflict test passes.
- [ ] Vaccination gate test passes.
- [ ] Invoice/payment arithmetic checked.
- [ ] Dashboard totals reconcile with seed data.
- [ ] Team knows which features are real versus simulated.
- [ ] Backup demo path prepared.
