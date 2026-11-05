# Margin: a multi-tenant notes platform

[![Tests](https://github.com/syedkhush31/multi-tenant-notes-platform/actions/workflows/test.yml/badge.svg)](https://github.com/syedkhush31/multi-tenant-notes-platform/actions/workflows/test.yml)

A mini Notion/Slack-style workspace where each **organisation (tenant)** has its own private notes, users and plan.
The focus of the project is **security: tenant isolation is enforced in the backend on every query**, and automated tests prove it.

**Stack:** React + Vite · Node.js + Express · MySQL (`mysql2`, no ORM) · JWT + bcrypt · Jest + Supertest · ESLint · GitHub Actions. Plain JavaScript.

## Features
- **Organisations as tenants.** Sign up creates an organisation and makes you its admin. Every query is filtered by the `tenant_id` from your verified token.
- **Notes:** create, edit, delete, search, pin. Pinned notes get their own section. Cards show the author and relative time.
- **Author permissions:** members change only their own notes; org admins change any note in their organisation.
- **Plans:** Free = max 3 notes per organisation, Pro = unlimited (upgrade is simulated, no payment).
- **Team management:** admins add users (with a temporary password they must change at first login) and change roles.
- **Passwords:** forgot / reset password (hashed, expiring, single-use links), change password, show/hide toggle, rate limiting.
- **Platform admin** (product owner): stats, all organisations (counts only, never note content), change plans, suspend organisations, audit log.
- **Design:** light and dark themes (toggle in the sidebar, saved in your browser), keyboard shortcuts (`Ctrl/Cmd+K` search, `N` new note, `Esc` closes dialogs), responsive with a mobile drawer.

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

- The **Platform admin** lives in an internal "Notes Platform HQ" organisation, so "own organisation" above means HQ. The flag can **only be set in the database** (`seed.sql` or `node scripts/makePlatformAdmin.js <email>`), never through any API.
- A suspended organisation gets `403 Organisation suspended` on every request.

## Screenshots
| Dark | Light |
|---|---|
| ![Login (dark)](screenshots/dark-login.png) | ![Login (light)](screenshots/light-login.png) |
| ![Notes, Free plan 2 of 3 used (dark)](screenshots/dark-notes.png) | ![Notes, Free plan 2 of 3 used (light)](screenshots/light-notes.png) |
| ![Team (dark)](screenshots/dark-team.png) | ![Team (light)](screenshots/light-team.png) |
| ![Billing (dark)](screenshots/dark-billing.png) | ![Billing (light)](screenshots/light-billing.png) |
| ![Platform admin (dark)](screenshots/dark-platform-admin.png) | ![Platform admin (light)](screenshots/light-platform-admin.png) |
| ![Forgot password (dark)](screenshots/dark-forgot-password.png) | ![Forgot password (light)](screenshots/light-forgot-password.png) |

The Free-plan limit (a 4th note is refused, with an Upgrade link):

![Free plan limit](screenshots/dark-note-limit.png)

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
If you created the database before a feature was added, run the migrations you are missing once (no data is lost):
```bash
mysql -u root -p notes_platform < server/sql/migrations/002_platform_admin.sql   # platform admin, suspension, audit log
mysql -u root -p notes_platform < server/sql/migrations/003_password_reset.sql   # password reset + forced password change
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

## Testing password reset (no email service needed)
In development the "email" is printed in the **server terminal**:
1. Open `http://localhost:5173/forgot-password`, enter `alice@acme.test` and submit. The page always says "If an account exists, a reset link has been sent".
2. Look at the terminal running `npm run dev` in `server/`. You will see a block starting with `----- EMAIL (development: printed instead of sent) -----` containing a link like `http://localhost:5173/reset-password?token=...`.
3. Open that link and choose a new password. The link works once and expires after 30 minutes.

To send real email later: `cd server && npm install nodemailer`, then set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` in `.env`. Nothing else changes (see `server/src/utils/mailer.js`).

New users added on the **Team** page get a temporary password and must choose their own at first login.

## Run the tests and lint
The tests create (and drop) a separate database called `notes_platform_test`, so your real data is never touched. GitHub Actions runs the same checks (lint, tests against MySQL 8, client build) on every push and pull request.
```bash
cd server
npm test
npm run lint

cd ../client
npm run lint
```

## API (all responses: `{ success, message, data }`)
| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/signup | public | Create organisation + Org admin |
| POST | /api/auth/login | public | Log in, returns JWT |
| POST | /api/auth/forgot-password | public | Request a reset link (same answer for every email) |
| POST | /api/auth/reset-password | public | Set a new password with a reset token |
| GET | /api/auth/me | any user | Current user |
| POST | /api/auth/change-password | any user | Change your password (needs the current one) |
| GET | /api/notes?search= | any user | List/search my org's notes (pinned first, with author name) |
| POST | /api/notes | any user | Create note (Free plan limit: 3) |
| GET | /api/notes/:id | any user | Read a note in my org |
| PUT / DELETE | /api/notes/:id | author or org admin | Edit / delete (others get 403) |
| PATCH | /api/notes/:id/pin | author or org admin | Toggle pin |
| GET / POST | /api/users | Org admin | List / add users in my org (new users must change their password) |
| PATCH | /api/users/:id/role | Org admin | Change role |
| GET | /api/organisation | any user | Plan and note usage |
| POST | /api/organisation/upgrade | Org admin | Simulated upgrade to Pro |
| GET | /api/admin/stats | Platform admin | Totals: organisations, users, notes, free/pro |
| GET | /api/admin/organisations | Platform admin | Name, plan, status, user/note counts (no note content) |
| PATCH | /api/admin/organisations/:id/plan | Platform admin | Set free/pro (audited) |
| PATCH | /api/admin/organisations/:id/suspend | Platform admin | Suspend / unsuspend (audited) |
| GET | /api/admin/audit-log | Platform admin | Latest 100 platform-admin actions |

## Docs
- [docs/SECURITY.md](docs/SECURITY.md): how tenant isolation, permissions, password handling and the platform admin work, and what the tests prove
- [docs/INTERVIEW_NOTES.md](docs/INTERVIEW_NOTES.md): design decisions and likely interview questions
