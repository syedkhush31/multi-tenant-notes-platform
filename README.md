# Multi-Tenant Notes Platform

[![Tests](https://github.com/syedkhush31/multi-tenant-notes-platform/actions/workflows/test.yml/badge.svg)](https://github.com/syedkhush31/multi-tenant-notes-platform/actions/workflows/test.yml)

A mini Notion/Slack-style workspace where each **organisation (tenant)** has its own private notes, users and plan.
The focus of the project is **security: tenant isolation is enforced in the backend on every query**, and automated tests prove it.

**Stack:** React + Vite · Node.js + Express · MySQL (`mysql2`, no ORM) · JWT + bcrypt · Jest + Supertest. Plain JavaScript.

## Roles
| | Platform admin | Org admin | Member |
|---|:-:|:-:|:-:|
| Read all notes in own organisation | yes | yes | yes |
| Create notes | yes | yes | yes |
| Edit / pin / delete **own** notes | yes | yes | yes |
| Edit / pin / delete **others'** notes in own org | yes | **yes** | no (403) |
| Add users, change roles, upgrade own plan | yes | yes | no (403) |
| See platform stats and all organisations (counts only) | **yes** | no (403) | no (403) |
| Change any organisation's plan, suspend / unsuspend it | **yes** | no (403) | no (403) |
| Read another organisation's note titles or content | **never** | never | never |

- Sign up creates a new organisation and makes you its **Org admin**.
- The **Platform admin** is the product owner. It lives in an internal "Notes Platform HQ" organisation, so the "own organisation" rows above only ever mean HQ. The flag can **only be set in the database** (`seed.sql` or `node scripts/makePlatformAdmin.js <email>`), never through any API.
- Plans: **Free** = max 3 notes per organisation, **Pro** = unlimited (upgrade is simulated, no payment).
- A suspended organisation gets `403 Organisation suspended` on every request.

## Screenshots
| Login | Notes (Free plan, 2 of 3 used) |
|---|---|
| ![Login](screenshots/01-login.png) | ![Notes](screenshots/02-notes.png) |

| Free-plan limit reached | Member view (can only change own notes) |
|---|---|
| ![Limit](screenshots/03-note-limit.png) | ![Member](screenshots/06-member-view.png) |

| Team (org admin) | Billing (org admin) |
|---|---|
| ![Team](screenshots/04-team.png) | ![Billing](screenshots/05-billing.png) |

**Platform admin** — stats, organisations (counts only, never note content) and the audit log:

![Platform admin](screenshots/07-platform-admin.png)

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

### Upgrading an existing database
If you created the database before the platform-admin feature, run this once (no data is lost):
```bash
mysql -u root -p notes_platform < server/sql/migrations/002_platform_admin.sql
```

### Making someone a platform admin
```bash
cd server
node scripts/makePlatformAdmin.js someone@example.com
```

## Demo data (optional)
Load sample organisations (safe to re-run; it only resets the demo organisations):
```bash
mysql -u root -p < server/sql/seed.sql
```
All demo users share the password **`Password123!`**.

| Organisation | Plan | Role | Email |
|---|---|---|---|
| Notes Platform HQ | Pro | **Platform admin** | owner@notesplatform.test |
| Acme | Free (2 of 3 notes used) | Org admin | alice@acme.test |
| Acme | Free | Member | bob@acme.test |
| Acme | Free | Member | carol@acme.test |
| Globex | Pro | Org admin | grace@globex.test |
| Globex | Pro | Member | henry@globex.test |
| Globex | Pro | Member | irene@globex.test |

Try Alice and Grace in two browsers (each sees only their own organisation), Bob (can only change his own notes) and the owner (Platform admin page).

## Run the tests
The tests create (and drop) a separate database called `notes_platform_test`, so your real data is never touched.
```bash
cd server
npm test
```

## API (all responses: `{ success, message, data }`)
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/signup | public | Create organisation + Org admin |
| POST | /api/auth/login | public | Log in, returns JWT |
| GET | /api/auth/me | any user | Current user |
| GET | /api/notes?search= | any user | List/search my org's notes (pinned first, with author name) |
| POST | /api/notes | any user | Create note (Free plan limit: 3) |
| GET | /api/notes/:id | any user | Read a note in my org |
| PUT / DELETE | /api/notes/:id | author or org admin | Edit / delete (others get 403) |
| PATCH | /api/notes/:id/pin | author or org admin | Toggle pin |
| GET / POST | /api/users | Org admin | List / add users in my org |
| PATCH | /api/users/:id/role | Org admin | Change role |
| GET | /api/organisation | any user | Plan and note usage |
| POST | /api/organisation/upgrade | Org admin | Simulated upgrade to Pro |
| GET | /api/admin/stats | Platform admin | Totals: organisations, users, notes, free/pro |
| GET | /api/admin/organisations | Platform admin | Name, plan, status, user/note counts (no note content) |
| PATCH | /api/admin/organisations/:id/plan | Platform admin | Set free/pro (audited) |
| PATCH | /api/admin/organisations/:id/suspend | Platform admin | Suspend / unsuspend (audited) |
| GET | /api/admin/audit-log | Platform admin | Latest 100 platform-admin actions |

## Docs
- [docs/SECURITY.md](docs/SECURITY.md) — how tenant isolation, permissions and the platform admin work, and what the tests prove
- [docs/INTERVIEW_NOTES.md](docs/INTERVIEW_NOTES.md) — design decisions and likely interview questions
