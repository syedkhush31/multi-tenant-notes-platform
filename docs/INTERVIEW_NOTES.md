# Interview notes

## One-minute pitch
"A multi-tenant notes SaaS. Each company is a tenant with its own users and notes. I used a shared database with a `tenant_id` column on every table, and the backend takes the tenant from the signed JWT, never from the client, and adds it to every query. I wrote tests where a user from another organisation tries to read, edit and delete notes and gets 404."

## Data model
```
organisations (id, name, plan)
   1 ── * users  (id, tenant_id, email, password_hash, role)
   1 ── * notes  (id, tenant_id, created_by, title, content, is_pinned)
```

## Request flow
```
Browser --Bearer JWT--> Express
  authenticate: verify signature -> load user from DB -> req.user = {id, tenantId, role}
  requireRole('admin') (only on admin routes)
  route handler: SQL always has  WHERE ... AND tenant_id = req.user.tenantId
  response: { success, message, data }
```

## Key decisions and trade-offs
- **Shared DB + tenant_id column** (vs database-per-tenant): simpler and cheaper; the cost is that isolation depends on every query being filtered, hence the tests.
- **404 instead of 403** for other tenants' notes: doesn't reveal that an id exists.
- **Auth middleware reads the user from the DB** each request: one extra query, but role changes and deleted users take effect immediately.
- **Transaction + `FOR UPDATE`** for the Free limit: prevents two parallel requests creating a 4th note (a test fires 6 at once).
- **No ORM**: raw parameterised SQL shows I understand what is sent to the database.
- **Admin creates users with a temporary password**: avoids building an email service; invite tokens are the natural next step.

## Likely questions
- *What stops tenant A seeing tenant B's notes?* tenant_id from the verified token on every query + tests.
- *What if a developer forgets the filter in a new query?* Biggest risk of this design. Mitigations: code review, CLAUDE.md rule, tests; improvement: a helper that always adds tenant_id.
- *Why bcrypt?* Slow, salted hash; resists brute force if the DB leaks.
- *Why is the JWT not enough on its own?* Tokens can't be revoked before expiry, so I re-check the user in the DB.
- *How does search avoid injection?* Parameterised `LIKE ?`, with `%`/`_` escaped.
- *How would you scale?* Index on `(tenant_id, ...)`, read replicas, pagination, FULLTEXT search.
