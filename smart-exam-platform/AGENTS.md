# Smart Exam Platform - Agent Instructions

## Quick Commands (run from repo root)

```bash
# Install all deps
npm run install:all

# Initialize DB (SQLite dev)
npm run db:init

# Start all services (3 terminals)
npm run backend:dev     # Terminal 1: FastAPI on :8000
npm run dev:student     # Terminal 2: Vite on :5173
npm run dev:admin       # Terminal 3: Vite on :5174
```

## Architecture

- **student-portal/** - React + TS + Vite (port 5173)
- **admin-generator/** - React + TS + Vite (port 5174)
- **backend/** - FastAPI + SQLAlchemy (port 8000)
- **database/** - Migrations & seed data

## Key Conventions

### Backend
- Entry: `backend/main.py`
- Config: `backend/app/core/config.py` (env via `.env`)
- Auth: JWT + Argon2, role-based (student/admin)
- Migrations: `alembic` in `backend/`
- Run tests: `cd backend && pytest`

### Frontend (both portals)
- `npm run dev` - dev server
- `npm run build` - production build (runs `tsc && vite build`)
- `npm run lint` - ESLint (strict, max-warnings 0)
- Path aliases: `@/` → `src/`
- API client: `src/services/api.ts` (axios with interceptors)

### Auth Flow
- Tokens in localStorage (`access_token`, `refresh_token`)
- `useAuth` hook in both portals handles refresh
- Protected routes redirect to `/login`

### Exam Security (student-portal)
- Server-authoritative timer (synced every 30s)
- Auto-submit on tab switch (`visibilitychange`, `beforeunload`)
- Idempotent submission (one per attempt)
- Question time tracking via `useQuestionTimeTracker`

## Common Tasks

### Add backend endpoint
1. Add schema in `app/schemas/schemas.py`
2. Add route in `app/api/{auth,student,admin}.py`
3. Add logic in `app/services/`
4. Run `npm run migrate:create "description"` then `npm run migrate`

### Add frontend page
1. Create component in `src/pages/`
2. Add route in `App.tsx`
3. Add to Layout navigation if needed

### Database changes
- Edit models in `app/models/models.py`
- Generate: `npm run migrate:create "msg"`
- Apply: `npm run migrate`

## Environment

- Backend `.env` in `backend/` (see `config.py` for required vars)
- Default DB: SQLite (`exam_platform.db`)
- Prod: PostgreSQL via `DATABASE_URL`

## Ports
- 5173 - Student Portal
- 5174 - Admin Generator
- 8000 - Backend API
- 8000/docs - Swagger UI

## Default Credentials (dev)
- Admin: admin@example.com / admin123
- Student: student@example.com / student123