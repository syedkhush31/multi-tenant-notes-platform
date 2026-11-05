# Security design

## Threat we care most about
A logged-in user from Organisation B trying to read, edit or delete data that belongs to Organisation A.

## How tenant isolation works
1. **Tenant comes from the token, not the request.** `authenticate` (`server/src/middleware/auth.js`) verifies the JWT signature, then loads the user row from the database and sets `req.user.tenantId` from that row. A `tenant_id` in a request body, query string or URL is never used.
2. **Every notes query filters by `tenant_id`.** Example: `... WHERE n.id = ? AND n.tenant_id = ?`. A note id from another tenant matches zero rows, so the API answers **404** (not 403), which does not even reveal that the note exists. See `server/src/routes/notes.js`.
3. **Search keeps the filter outside the OR.** `WHERE n.tenant_id = ? AND (n.title LIKE ? OR n.content LIKE ?)`. LIKE wildcards typed by users are escaped.
4. **User management is scoped too.** Admin routes (`users.js`) filter by the admin's own `tenant_id`, so an admin cannot change roles of users in other organisations. Upgrade only updates the caller's own organisation.
5. **Tokens are re-checked against the database.** If a token's `tenantId` doesn't match the user's real tenant, or the user was deleted, the request is rejected (401). Role changes apply immediately.

## Author-based note permissions
Inside one organisation, **members can edit / pin / delete only notes they created; org admins can change any note in their own organisation.** Everyone in the organisation can read every note.

- One helper, `canModifyNote(user, note)` in `routes/notes.js`: `user.role === 'admin' || note.created_by === user.id`.
- **Order of checks is deliberate:** (1) load the note *with the tenant filter* → another organisation gets **404**; (2) only then check authorship → a colleague gets **403 "You can only edit your own notes"**. If the order were reversed, a 403 would tell an outsider that the note exists.
- Being an **org admin never reaches across organisations**: the admin of org B still gets 404 on org A's notes.
- The UI hides edit/pin/delete buttons the user can't use, but that is only cosmetic; the backend is the enforcement.
- The author name shown on cards comes from a JOIN that also matches `tenant_id`.

## Platform admin (super admin)
The product owner needs to run the business (see all organisations, change plans, suspend abusers) **without being able to read customers' notes**.

- **How it's granted:** `users.is_platform_admin` (default `FALSE`). It is set only by `seed.sql` or `node scripts/makePlatformAdmin.js <email>`. **No API route ever writes this column**: signup and `POST /api/users` use fixed column lists, role changes only touch `role`, and tests send `is_platform_admin: true` to each and verify the database value stays `0`.
- **How it's checked:** `requirePlatformAdmin` reads the flag from the **database row** loaded by `authenticate`, never from the JWT, so a validly-signed token that merely *claims* `isPlatformAdmin` is still rejected (tested). Org admins and members get 403 on every `/api/admin` route.
- **Why it can't read note content:** the `/api/admin` routes only run aggregate queries (`COUNT(*)`) and select organisation metadata. No query there selects `notes.title` or `notes.content`; a test creates a note with a unique secret string and asserts it never appears in the admin responses. The platform admin's *normal* notes routes are still tenant-scoped, and they belong to the internal "Notes Platform HQ" organisation, so they see nothing from customers (also tested).
- **Suspension:** a platform admin can suspend an organisation. `authenticate` (the single choke point every protected route passes) JOINs `organisations` and returns **403 "Organisation suspended"** for every user of that organisation, including users who already hold a valid token. Login also refuses, but only after the password is verified, so it can't be used to probe which emails exist. The platform admin cannot suspend their own organisation (prevents locking themselves out).
- **Audit log:** every successful platform-admin action (plan change, suspend, unsuspend) is inserted into `audit_log` (admin, action, organisation, details, timestamp) **in the same transaction** as the change, so a change can't happen without a record. Rejected requests (bad input, unknown organisation) are not logged. The log is shown on the Admin page. If an organisation is deleted the row stays (`ON DELETE SET NULL`) and the organisation name is kept in `details`.

## Other protections
| Risk | Defence |
|---|---|
| SQL injection | Parameterised queries (`?`) everywhere, no string-built SQL |
| Password theft | bcrypt hashes; hashes never returned by the API |
| User enumeration | Login returns the same message for wrong email and wrong password |
| Brute force | Rate limit on `/api/auth` |
| Forged / unsigned tokens | `jsonwebtoken.verify` with a secret from `.env`; `alg: none` rejected |
| Privilege escalation | `requireRole('admin')` and `requirePlatformAdmin` middleware on the backend; UI hiding is cosmetic |
| Mass assignment | Routes read only the fields they need from the body (never `tenant_id`, `role` on signup, `is_platform_admin`) |
| Plan-limit race | Note creation runs in a transaction with `SELECT ... FOR UPDATE` on the organisation row |
| Removing the last admin | Role change locks admin rows and refuses to demote the last admin |
| XSS | React escapes text; helmet sets safe headers |
| Autofill leaking credentials into "add user" form | `autoComplete="off"` / `"new-password"` on that form |

## What the tests prove
`server/tests/tenantIsolation.test.js`: a user of org B gets **404** and the database stays unchanged when trying to read, edit, delete or pin org A's note, list or search for its content, or change org A's user roles; forged `tenant_id` values are ignored; wrongly-signed, tenant-mismatched, garbage and `alg: none` tokens are rejected.
`server/tests/notePermissions.test.js`: members get 403 on others' notes (edit, pin, delete) and the data is unchanged; authors and org admins succeed; other organisations still get 404.
`server/tests/platformAdmin.test.js`: org admins/members get 403 and anonymous users 401 on every `/api/admin` route; the flag can't be set through signup or user APIs; admin responses contain no note content; suspension blocks every request for that organisation and nobody else; actions are audited.

## Known limitations / future work
- Isolation relies on every query including `tenant_id` (enforced by convention, review and tests). A stronger option is a query helper or database row-level policies.
- Admins set a temporary password; a real product would send invite links by email.
- Single long-lived JWT in localStorage; production would use short-lived tokens + refresh tokens (httpOnly cookies).
- Upgrade is simulated; no payment provider.
- The platform admin is a single powerful account: production should add 2FA and alerting on audit-log events.
