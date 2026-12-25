# PAWTOCOL — Front-End

React + Vite + TypeScript + Tailwind CSS front-end for the PAWTOCOL multi-location pet-care operations platform, integrated with the FastAPI backend at `/api/v1`.

## Backend Integration

By default, the front-end connects directly to the FastAPI backend specified by `VITE_API_BASE_URL` (default `http://localhost:8000`).

- **Single API client (`src/api/client.ts` + `src/api/httpClient.ts`)**: All calls target `/api/v1/*` and `/health`, attach `Authorization: Bearer <token>`, handle `401` invalidation, and parse the standard `{ error: { code, message, details } }` envelope.
- **Session persistence (`src/lib/authStore.ts` + `src/features/auth/AuthContext.tsx`)**: Short-lived JWTs are kept in memory and mirrored to tab-scoped `sessionStorage` (never `localStorage`), hydrating the user on reload via `GET /api/v1/auth/me`.
- **Payment idempotency**: `POST /api/v1/invoices/{id}/payments` sends a per-attempt `Idempotency-Key` header.
- **Optional offline mock mode**: Set `VITE_USE_MOCK_API=true` in `front-end/.env` to preview the UI without a running backend.

## Running Locally (Full Stack)

1. Start PostgreSQL and run backend migrations:
   ```bash
   cd backend
   uv sync
   uv run alembic upgrade head
   uv run uvicorn app.main:app --reload --port 8000
   ```
2. Start the front-end:
   ```bash
   cd front-end
   cp .env.example .env
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`. Ensure backend `CORS_ORIGINS` includes `http://localhost:5173` (default in `backend/app/core/config.py`).
