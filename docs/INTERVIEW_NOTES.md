# Interview notes

## One-minute pitch
"A multi-tenant notes SaaS. Each company is a tenant with its own users and notes. I used a shared database with a `tenant_id` column on every table, and the backend takes the tenant from the signed JWT, never from the client, and adds it to every query. Inside a company, members can only change their own notes while admins can change any. There's also a platform admin role for the product owner who can see counts, change plans and suspend organisations, but can't read anyone's notes, and every action is audited. I wrote tests where a user from another organisation tries to read, edit and delete notes and gets 404."

## Data model
```
organisations (id, name, plan[free|pro], status[active|suspended])
   1 ── * users  (id, tenant_id, email, password_hash, role[admin|member], is_platform_admin)
   1 ── * notes  (id, tenant_id, created_by -> users.id, title, content, is_pinned)
users (... must_change_password)
users 1 ── * audit_log (admin_user_id, action, organisation_id NULL, details, created_at)
users 1 ── * password_resets (user_id, token_hash CHAR(64) UNIQUE, expires_at, used_at)
```

## Request flow
```
Browser --Bearer JWT--> Express
  authenticate: verify signature -> load user + organisation from DB
        -> 401 if invalid, 403 "Organisation suspended" if suspended
        -> req.user = {id, tenantId, role, isPlatformAdmin}
  requireRole('admin') / requirePlatformAdmin   (only on those routes)
  route handler: SQL always has  WHERE ... AND tenant_id = req.user.tenantId
  response: { success, message, data }
```

## Three levels of access
| Level | How you become it | Can do |
|---|---|---|
| Member | added by an org admin | read all org notes; change own notes |
| Org admin | signup (creates org) or promoted by an org admin | everything in own org: any note, users, plan |
| Platform admin | **database only** (`seed.sql` / `makePlatformAdmin.js`) | `/api/admin`: stats, org list, plan, suspend, audit log |

## Key decisions and trade-offs
- **Shared DB + tenant_id column** (vs database-per-tenant): simpler and cheaper; the cost is that isolation depends on every query being filtered, hence the tests.
- **404 instead of 403** for other tenants' notes: doesn't reveal that an id exists. **But 403** for a colleague's note: they're in the same org, so existence isn't secret and a clear message is more useful. The code checks tenant first, then authorship.
- **Author permission = one helper function** (`canModifyNote`) used by edit, pin and delete, so the rule lives in one place.
- **Platform admin still has a home organisation** ("Notes Platform HQ"). Alternative: make `tenant_id` nullable for them. I chose the HQ org because every table and query keeps the simple invariant "every user has a tenant", so no code path needs a special case for `NULL`.
- **Privacy by construction:** admin routes only run `COUNT(*)` and organisation-metadata queries; they never select note title/content. A test searches the response for a secret string.
- **The flag can't be set via the API at all** (no route writes it), instead of "only allowed if you're already an admin" checks that could have bugs.
- **`isPlatformAdmin` is read from the DB, not the JWT:** tokens can't be revoked, so I don't trust claims in them for privileges. Same reason suspension takes effect immediately for already-logged-in users.
- **Audit log in the same transaction** as the change: no change without a record.
- **Transaction + `FOR UPDATE`** for the Free limit: prevents two parallel requests creating a 4th note (a test fires 6 at once).
- **No ORM**: raw parameterised SQL shows I understand what is sent to the database.
- **Admin creates users with a temporary password**: avoids building an email service; invite tokens are the natural next step.

## Likely questions
- *What stops tenant A seeing tenant B's notes?* tenant_id from the verified token on every query + tests.
- *What stops a member editing a colleague's note?* `canModifyNote` in the backend (403); the UI hiding buttons is cosmetic.
- *Why 404 for another tenant but 403 for a colleague?* Information leakage: an outsider shouldn't learn the note exists.
- *Can the platform admin read my notes?* Not through the admin API (aggregates only, tested). They'd need direct database access, which is an operational control (and why the audit log and 2FA matter).
- *How could someone become a platform admin?* Only by changing the database. There's no endpoint, signup ignores the field (tested).
- *What happens when an organisation is suspended?* Every request returns 403 in `authenticate`, including users with a still-valid token.
- *What if a developer forgets the tenant filter in a new query?* Biggest risk of this design. Mitigations: code review, CLAUDE.md rule, tests; improvement: a helper that always adds tenant_id.
- *Why bcrypt?* Slow, salted hash; resists brute force if the DB leaks.
- *Why is the JWT not enough on its own?* Tokens can't be revoked before expiry, so I re-check the user and organisation in the DB.
- *How does search avoid injection?* Parameterised `LIKE ?`, with `%`/`_` escaped.
- *How would you scale?* Index on `(tenant_id, ...)`, read replicas, pagination, FULLTEXT search.
- *How does password reset work, and why is it safe?* The server emails a random 32-byte token but stores only its SHA-256 hash, so a database leak can't reset accounts. The link expires in 30 minutes, works once (row locked in a transaction), and a newer link cancels older ones. The forgot-password endpoint gives the same answer for every email, so you can't discover who has an account.
- *Why hash a reset token with SHA-256 and not bcrypt?* The token is 256 bits of randomness, not a human-chosen password, so it can't be guessed or dictionary-attacked; a fast hash is enough and lets us look the row up by hash directly. bcrypt is for low-entropy passwords.
- *How do you stop email enumeration?* Same status code and message for existing, unknown, malformed and suspended accounts, errors from the mailer are swallowed, and the endpoint is rate-limited. (Remaining gap: tiny timing differences.)
- *Why force admin-created users to change their password?* The admin chose and knows the temporary password. `authenticate` returns 403 for everything except "who am I" and "change password" until it is changed, so the temporary password is useless for anything else. The check lives in the one middleware every route uses, so no route can forget it.
- *How would you send real emails?* All mail goes through `sendMail()` in one module. Install Nodemailer and set `SMTP_*` variables; nothing else changes. In development it prints the link to the server console.
- *What happens to open sessions after a password reset?* They keep working until the JWT expires, because JWTs are stateless. To fix it I would add a `token_version` column to users, put it in the JWT, and compare on every request.
- *What does your CI do?* GitHub Actions starts a PostgreSQL service, installs dependencies, runs ESLint, the full Jest suite against a real database and a production build of the client on every push and pull request. The badge in the README shows the result.
- *How did you do dark mode?* Every colour is a CSS variable defined under `data-theme="light|dark"` on `<html>`. The default follows the system setting, the toggle saves the choice in `localStorage`, and a tiny inline script in `index.html` applies it before React loads so there is no flash. The sidebar uses its own always-dark variables.
- *What accessibility choices did you make?* Text on the emerald accent is dark green because white fails contrast; focus rings are visible; icon buttons have `aria-label`s; modals close with Esc; skeleton loaders respect `prefers-reduced-motion`; the layout works from 390 px wide.
- *Why is the Free-plan check in a transaction?* To stop two simultaneous requests both passing the "under 3 notes" check; the organisation row is locked with `FOR UPDATE`.
