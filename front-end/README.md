# PAWTOCOL — Front-End

React + Vite + TypeScript + Tailwind CSS front-end for the PAWTOCOL multi-location pet-care operations platform, built strictly against `AGENT.md`, `PLAN.md`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

## Standalone Mode (No Backend Integration Yet)

By default, the front-end runs in **Standalone Mock Mode** (`VITE_USE_MOCK_API=true`) backed by a contract-compliant in-browser mock adapter (`src/api/mockAdapter.ts`). No network calls are made to the backend yet.

All business invariants from `AGENT.md` and `API_CONTRACT.md` are mirrored in the mock adapter so every flow can be verified end-to-end:
- Role-aware routing & ownership isolation (`CUSTOMER`, `STAFF`, `ADMIN`)
- Pet profile CRUD & vaccination tracking
- Booking creation, overlap conflict rejection (`409 BOOKING_CONFLICT`), status state machine (`409 INVALID_STATUS_TRANSITION`), rescheduling, and staff assignment
- Daycare check-in vaccination gate (`422 VACCINATION_REQUIREMENT_NOT_MET` for missing/overdue Rabies or DHPP) and check-out with late-pickup extra charge calculation
- Idempotent invoice generation on completion & partial/full manual payment recording (`UPI`, `CARD`, `CASH`, `BANK_TRANSFER`)
- Live Admin Dashboard KPIs & Staff Utilisation report

### Demo Accounts (Standalone Mode)

| Role | Email | Password | Seeded Context |
|---|---|---|---|
| `CUSTOMER` | `sarah@example.com` | `SarahPass123!` | Owns **Bruno** (vaccines up to date) & **Milo** (overdue Rabies) |
| `STAFF` | `aarav@pawtocol.in` | `StaffPass123!` | Assigned grooming & daycare bookings |
| `ADMIN` | `admin@pawtocol.in` | `AdminPass123!` | Full multi-location dashboard, catalogue, staff & billing |

## Getting Started

```bash
cd front-end
npm install
npm run dev
```

Open `http://localhost:5173`.

## Connecting to the Backend Later

When ready to integrate with the FastAPI backend:
1. Copy `front-end/.env.example` to `front-end/.env`.
2. Set `VITE_USE_MOCK_API=false` and `VITE_API_BASE_URL=http://localhost:8000` (or the deployed Render backend URL).
3. All components route through the single API client module (`src/api/client.ts`), which delegates directly to `src/api/httpClient.ts` once mock mode is disabled.
