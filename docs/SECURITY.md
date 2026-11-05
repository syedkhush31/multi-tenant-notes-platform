# Security design

## Threat we care most about
A logged-in user from Organisation B trying to read, edit or delete data that belongs to Organisation A.

## How tenant isolation works
1. **Tenant comes from the token, not the request.** `authenticate` (`server/src/middleware/auth.js`) verifies the JWT signature, then loads the user row from the database and sets `req.user.tenantId` from that row. A `tenant_id` in a request body, query string or URL is never used.
2. **Every notes query filters by `tenant_id`.** Example: `SELECT * FROM notes WHERE id = ? AND tenant_id = ?`. A note id from another tenant matches zero rows, so the API answers **404** (not 403), which does not even reveal that the note exists. See `server/src/routes/notes.js`.
3. **Search keeps the filter outside the OR.** `WHERE tenant_id = ? AND (title LIKE ? OR content LIKE ?)`. LIKE wildcards typed by users are escaped.
4. **User management is scoped too.** Admin routes (`users.js`) filter by the admin's own `tenant_id`, so an admin cannot change roles of users in other organisations. Upgrade only updates the caller's own organisation.
5. **Tokens are re-checked against the database.** If a token's `tenantId` doesn't match the user's real tenant, or the user was deleted, the request is rejected (401). Role changes apply immediately.

## Other protections
| Risk | Defence |
|---|---|
| SQL injection | Parameterised queries (`?`) everywhere, no string-built SQL |
| Password theft | bcrypt hashes; hashes never returned by the API |
| User enumeration | Login returns the same message for wrong email and wrong password |
| Brute force | Rate limit on `/api/auth` |
| Forged / unsigned tokens | `jsonwebtoken.verify` with a secret from `.env`; `alg: none` rejected |
| Privilege escalation | `requireRole('admin')` middleware on the backend; UI hiding is cosmetic |
| Plan-limit race | Note creation runs in a transaction with `SELECT ... FOR UPDATE` on the organisation row |
| Removing the last admin | Role change locks admin rows and refuses to demote the last admin |
| XSS | React escapes text; helmet sets safe headers |

## What the tests prove (`server/tests/tenantIsolation.test.js`)
User of org B gets **404** and the database stays unchanged when trying to: read, edit, delete or pin org A's note; list or search for org A's content; change org A's user roles. Also: forged `tenant_id` in body/query is ignored; wrongly-signed, tenant-mismatched, garbage and `alg: none` tokens are rejected; a same-org colleague *can* see the note (control test so the 404s aren't just a broken route).

## Known limitations / future work
- Isolation relies on every query including `tenant_id` (enforced by convention, review and tests). A stronger option is a query helper or database row-level policies.
- Admins set a temporary password; a real product would send invite links by email.
- Single long-lived JWT in localStorage; production would use short-lived tokens + refresh tokens (httpOnly cookies).
- Upgrade is simulated; no payment provider.
