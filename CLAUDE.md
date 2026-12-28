# Multi-Tenant Notes Platform

A multi-tenant SaaS notes app (mini Notion/Slack-style workspace). Portfolio project where **security (tenant isolation) is the main point**.

## Stack
- Client: React + Vite (`client/`), plain JavaScript
- Server: Node.js + Express (`server/`), plain JavaScript
- Database: PostgreSQL via `pg` (`server/src/config/postgres.js`). No ORM.
- Auth: JWT + bcrypt
- No TypeScript anywhere.

## Rules

1. **Never add Co-Authored-By lines to commits.** (No attribution trailers of any kind.)
2. **API responses always use `{ success, message, data }`** — for successes and errors alike.
3. **Every notes query must filter by `tenant_id` from the authenticated user** (taken from the verified JWT, i.e. `req.user.tenantId`). Never read `tenant_id` from the request body, query string, or URL params.
4. **Keep code simple and well commented.** The author is a recent graduate who must explain every part in interviews. Prefer plain, readable code over clever abstractions. Comment the *why*, especially around security decisions.

## Security principles
- Tenant isolation is enforced on the backend in every query, not in the UI.
- Use parameterized queries (`?` placeholders) only — never string-concatenate SQL.
- Cross-tenant access returns 404 (not 403) so note existence is not leaked.
- Passwords are hashed with bcrypt; never log or return password hashes.
- Role checks (Admin vs Member) happen in backend middleware.
- Tests must prove a user from one organisation cannot read, edit, or delete another organisation's notes.

## Domain summary
- Organisation = tenant. Each user belongs to exactly one organisation.
- Sign-up creates a new organisation and makes that user its Admin.
- Roles: Admin (invite users, change roles, upgrade plan, manage notes), Member (manage notes only).
- Notes: create, edit, delete, search, pin.
- Plans: Free = max 3 notes per organisation; Pro = unlimited. Upgrade is simulated (no real payment).
