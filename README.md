# Multi-Tenant Notes Platform

A mini Notion/Slack-style workspace where each **organisation (tenant)** has its own private notes, users and plan.
The focus of the project is **security: tenant isolation is enforced in the backend on every query**, and automated tests prove it.

**Stack:** React + Vite · Node.js + Express · MySQL (`mysql2`, no ORM) · JWT + bcrypt · Jest + Supertest. Plain JavaScript.

## Features
- Sign up creates a new organisation and makes you its **Admin**.
- Roles: **Admin** (add users, change roles, upgrade plan, manage notes) and **Member** (manage notes).
- Notes: create, edit, delete, search, pin. You only ever see your own organisation's notes.
- Plans: **Free** = max 3 notes per organisation, **Pro** = unlimited (upgrade is simulated, no payment).

## Setup
Requires Node 18+ and MySQL 8.

```bash
# 1. Database
mysql -u root -p < server/sql/schema.sql

# 2. Backend
cd server
cp .env.example .env        # then edit DB_PASSWORD and JWT_SECRET
npm install
npm run dev                 # http://localhost:4000

# 3. Frontend (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

## Demo data (optional)
Load two sample organisations (safe to re-run):
```bash
mysql -u root -p < server/sql/seed.sql
```
All demo users share the password **`Password123!`**.

| Organisation | Plan | Role | Email |
|---|---|---|---|
| Acme | Free (2 of 3 notes used) | Admin | alice@acme.test |
| Acme | Free | Member | bob@acme.test |
| Acme | Free | Member | carol@acme.test |
| Globex | Pro | Admin | grace@globex.test |
| Globex | Pro | Member | henry@globex.test |
| Globex | Pro | Member | irene@globex.test |

Try logging in as Alice and Grace in two browsers: each sees only their own organisation's notes.

## Run the tests
The tests create (and drop) a separate database called `notes_platform_test`, so your real data is never touched.
```bash
cd server
npm test
```

## API (all responses: `{ success, message, data }`)
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/signup | public | Create organisation + Admin |
| POST | /api/auth/login | public | Log in, returns JWT |
| GET | /api/auth/me | any user | Current user |
| GET | /api/notes?search= | any user | List/search my org's notes (pinned first) |
| POST | /api/notes | any user | Create note (Free plan limit: 3) |
| GET/PUT/DELETE | /api/notes/:id | any user | Read/edit/delete a note in my org |
| PATCH | /api/notes/:id/pin | any user | Toggle pin |
| GET/POST | /api/users | Admin | List / add users in my org |
| PATCH | /api/users/:id/role | Admin | Change role |
| GET | /api/organisation | any user | Plan and note usage |
| POST | /api/organisation/upgrade | Admin | Simulated upgrade to Pro |

## Docs
- [docs/SECURITY.md](docs/SECURITY.md) — how tenant isolation works and what the tests prove
- [docs/INTERVIEW_NOTES.md](docs/INTERVIEW_NOTES.md) — design decisions and likely interview questions
