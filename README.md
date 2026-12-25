# PAWTOCOL

Multi-location pet-care operations platform for grooming, supervised daycare, and wellness services with role-based portals for **Customers**, **Staff**, and **Admins**.

**Live App:** https://trial-pawtocol.onrender.com

## Stack

- **Front-end (`front-end/`)**: React, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod
- **Back-end (`backend/`)**: FastAPI, SQLModel, Pydantic v2, Alembic, PostgreSQL (Neon), JWT + Argon2id

## Project Layout

- `front-end/` — Vite React SPA integrated with `/api/v1` (see [front-end/README.md](front-end/README.md))
- `backend/` — FastAPI REST API and Alembic migrations (see [backend/README.md](backend/README.md))
- `docker-compose.yml` — Full-stack Docker setup (PostgreSQL + FastAPI + Nginx SPA)
- `API_CONTRACT.md` · `DATABASE_SCHEMA.md` · `PLAN.md` · `AGENT.md` — Shared engineering specs and contracts

## Quick Start (Docker)

```bash
docker compose up --build
```

- **App**: `http://localhost:5173`
- **API & Docs**: `http://localhost:8000/health` · `http://localhost:8000/docs`

## Quick Start (Local)

1. **Back-end** — copy `.env.example` values into `backend/.env`:
   ```bash
   cd backend
   uv sync
   uv run alembic upgrade head
   uv run uvicorn app.main:app --reload --port 8000
   ```
2. **Front-end** — copy `front-end/.env.example` to `front-end/.env`:
   ```bash
   cd front-end
   npm install
   npm run dev
   ```
