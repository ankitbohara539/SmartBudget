# Smart Budget Tracker

A local full-stack budget tracker built with FastAPI, MySQL, React 19, and Vinext.

## Features

- Account registration, JWT access tokens, rotating HttpOnly refresh cookies, and logout revocation
- User-owned transactions, budgets, reports, and predictions
- Precise `DECIMAL(14,2)` money values and transaction soft deletion
- Keyword and optional TF-IDF transaction categorization
- Responsive dashboard with charts, loading states, and accessible forms
- Alembic migrations, structured API logs, health checks, and automated tests

## Requirements

- Python 3.13
- Node.js 22.13 or newer
- MySQL 8 running on port `3306`

## First-time setup

Create the database and application user in MySQL:

```sql
CREATE DATABASE smartbudget
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'smartbudget'@'localhost'
  IDENTIFIED BY 'choose-a-strong-password';

GRANT ALL PRIVILEGES ON smartbudget.*
  TO 'smartbudget'@'localhost';

FLUSH PRIVILEGES;
```

Set the same URL-encoded password in `backend/.env`, using
`backend/.env.example` as the template. Then install dependencies:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

cd ..\frontend
npm install
Copy-Item .env.example .env.local
```

## Database migration and seed

Run from the project root:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m scripts.seed
```

The seed creates this local demo account:

```text
Email: demo@smartbudget.dev
Password: DemoBudget123!
```

## Run locally

Backend terminal:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Frontend terminal:

```powershell
cd frontend
npm run dev
```

Open:

- App: <http://localhost:5173>
- API documentation: <http://localhost:8000/docs>
- Health: <http://localhost:8000/health>
- Database readiness: <http://localhost:8000/ready>

Always use `localhost:5173` in the browser. The frontend and API deliberately
use the same hostname so refresh cookies work reliably.

## Verification

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\ruff.exe check app scripts alembic
```

Frontend:

```powershell
cd frontend
npm test
npm run lint
npm run build
```

## Configuration notes

- Backend settings always load from `backend/.env`, regardless of the terminal working directory.
- Passwords containing special URL characters must be URL-encoded in `DATABASE_URL`.
- Keep `SECURE_COOKIES=false` for local HTTP development.
- Never commit `.env` or `.env.local` files.
- The API owns authentication and authorization; the frontend never stores refresh tokens in JavaScript.
