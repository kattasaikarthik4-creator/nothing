# Smart Exam Platform

A complete, production-oriented examination platform consisting of **two separate websites** that communicate through a shared backend and database.

## Architecture

```
smart-exam-platform/
├── student-portal/     # React + TypeScript + Vite (Port 5173)
├── admin-generator/    # React + TypeScript + Vite (Port 5174)
├── backend/            # FastAPI + SQLAlchemy (Port 8000)
├── database/           # Migrations & Seed data
└── docs/               # Documentation
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts |
| Backend | Python 3.11+, FastAPI, Pydantic, SQLAlchemy 2.0 |
| Database | PostgreSQL (production), SQLite (development) |
| Auth | JWT, Argon2, Role-based Access Control |

## Features

### Student Portal
- User registration & authentication
- Dashboard with performance analytics
- Available examinations list
- Exam interface with timer, navigation, question palette
- Real-time question-wise time tracking
- Auto-submit on tab switch / time expiry
- Detailed result analysis with explanations
- Time analysis charts
- Subject/topic-wise performance
- Exam history with filters

### Admin Generator
- Secure admin authentication
- Dashboard with statistics
- Subject & Topic management
- Question Bank (CRUD with filters)
- Exam creation & management
- **Question Paper Upload** (PDF, DOCX, TXT, CSV)
- Automatic question extraction with review
- Publish/Unpublish exams
- View student attempts & results

### Exam Security
- Server-authoritative timer
- Auto-submit on tab switch (Page Visibility API)
- Idempotent submission (prevents duplicates)
- Answers saved before submission
- Role enforcement on backend

## Quick Start

### Prerequisites
- Node.js 18+
- Python 3.11+
- npm/yarn

### Installation

```bash
# Clone and navigate
cd smart-exam-platform

# Install all dependencies
npm run install:all

# Initialize database
npm run db:init

# Start all services (run in separate terminals)
# Terminal 1 - Backend
npm run backend:dev

# Terminal 2 - Student Portal
npm run dev:student

# Terminal 3 - Admin Generator
npm run dev:admin
```

### Access URLs
- **Student Portal**: http://localhost:5173
- **Admin Generator**: http://localhost:5174
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

### Default Credentials
- **Admin**: admin@example.com / admin123
- **Student**: student@example.com / student123

## Development

### Backend Commands
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload

# Database migrations
alembic revision --autogenerate -m "description"
alembic upgrade head

# Run tests
pytest
```

### Frontend Commands
```bash
# Student Portal
cd student-portal
npm run dev          # Development server
npm run build        # Production build
npm run lint         # ESLint

# Admin Generator
cd admin-generator
npm run dev          # Development server (port 5174)
npm run build        # Production build
```

## Project Structure

### Backend
```
backend/
├── app/
│   ├── api/           # API routes (auth, student, admin)
│   ├── models/        # SQLAlchemy models
│   ├── schemas/       # Pydantic schemas
│   ├── services/      # Business logic
│   ├── core/          # Config, security
│   ├── database/      # Session management
│   └── utils/         # Utilities
├── main.py            # FastAPI app entry point
└── requirements.txt
```

### Frontend (Both portals)
```
src/
├── components/        # Reusable UI components
├── pages/             # Page components
├── layouts/           # Layout components
├── hooks/             # Custom React hooks
├── services/          # API service
├── types/             # TypeScript types
└── styles/            # Global styles (Tailwind)
```

## Key Implementation Details

### Exam Timer
- Server-authoritative (stored in backend)
- Syncs with client every 30 seconds
- Survives browser refresh
- Warning at 5 min and 1 min remaining

### Question Time Tracking
- Tracks time per question automatically
- Accumulates time when revisiting questions
- Saved to backend periodically
- Survives page refresh

### Auto-Submission
- Page Visibility API detects tab switches
- `beforeunload` and `pagehide` events
- Idempotent backend submission
- Only one submission per attempt

### Question Paper Extraction
1. Upload PDF/DOCX/TXT/CSV
2. Backend extracts text using PyMuPDF/python-docx
3. Regex-based question parsing
4. Review page for admin to fix issues
5. Save to Question Bank or Create Exam

## Color System
```css
--navy: #061744;
--coral: #F26345;
--light-gray: #EEEEEE;
--white: #FFFFFF;
--charcoal: #252525;
--muted-gray: #8A8A8A;
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Student registration
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/forgot-password` - Request reset
- `POST /api/auth/reset-password` - Reset password

### Student
- `GET /api/student/dashboard` - Dashboard data
- `GET /api/student/exams` - Available exams
- `POST /api/attempts/start` - Start exam
- `POST /api/attempts/{id}/answers` - Save answers
- `POST /api/attempts/{id}/time` - Update time
- `POST /api/attempts/{id}/submit` - Submit exam
- `GET /api/attempts/{id}/result` - Get results
- `GET /api/attempts/{id}/analysis` - Question analysis
- `GET /api/student/analytics/overview` - Performance dashboard

### Admin
- `GET /api/admin/stats` - Dashboard stats
- `POST /api/admin/subjects` - Create subject
- `POST /api/admin/topics` - Create topic
- `POST /api/admin/questions` - Create question
- `POST /api/admin/exams` - Create exam
- `POST /api/admin/exams/{id}/publish` - Publish exam
- `POST /api/admin/question-papers/upload` - Upload paper
- `POST /api/admin/question-papers/{id}/process` - Process paper
- `POST /api/admin/question-papers/{id}/save-to-bank` - Save to bank
- `POST /api/admin/question-papers/{id}/create-exam` - Create exam

## Testing

```bash
# Backend tests
cd backend
pytest -v

# Frontend linting
cd student-portal && npm run lint
cd admin-generator && npm run lint
```

## Deployment

### Production Checklist
1. Set `DEBUG=False`
2. Use strong `SECRET_KEY`
3. Configure PostgreSQL `DATABASE_URL`
4. Set proper `CORS_ORIGINS`
5. Use HTTPS
6. Set up reverse proxy (nginx)
7. Configure process manager (systemd/pm2)
8. Set up SSL certificates
9. Configure backup strategy

### Docker (Example)
```dockerfile
# Backend
FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]

# Frontend
FROM node:18-alpine
WORKDIR /app
COPY student-portal/package*.json .
RUN npm ci
COPY student-portal/ .
RUN npm run build
# Serve with nginx
```

## License

MIT License - feel free to use for educational or commercial purposes.