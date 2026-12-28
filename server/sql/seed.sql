-- Demo data: two customer organisations (1 admin + 2 members each) plus the
-- platform owner (super admin) in an internal "Notes Platform HQ" organisation.
--   Acme   -> Free plan (2 of 3 notes used)
--   Globex -> Pro plan
-- All demo users share the password:  Password123!
-- (the hash below is the bcrypt hash of that password)
--
-- Run after schema.sql:  psql -U postgres -d notes_platform -f sql/seed.sql
-- Safe to re-run: it removes the two demo organisations first (users and notes
-- are deleted automatically through ON DELETE CASCADE).

DELETE FROM organisations WHERE name IN ('Acme', 'Globex', 'Notes Platform HQ');

-- ---------- Notes Platform HQ (internal organisation of the platform owner) ----------
-- The platform admin still needs a home organisation (users.tenant_id is required),
-- but it is NOT a member of Acme or Globex, and admin routes never read note content.
-- is_platform_admin can only be set here or with scripts/makePlatformAdmin.js.
INSERT INTO organisations (name, plan) VALUES ('Notes Platform HQ', 'pro');

INSERT INTO users (tenant_id, name, email, password_hash, role, is_platform_admin) VALUES
  ((SELECT max(id) FROM organisations WHERE name = 'Notes Platform HQ'), 'Platform Owner', 'owner@notesplatform.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'admin', TRUE);

-- ---------- Acme (Free) ----------
INSERT INTO organisations (name, plan) VALUES ('Acme', 'free');

INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  ((SELECT max(id) FROM organisations WHERE name = 'Acme'), 'Alice Admin',  'alice@acme.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'admin'),
  ((SELECT max(id) FROM organisations WHERE name = 'Acme'), 'Bob Member',   'bob@acme.test',   '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'member'),
  ((SELECT max(id) FROM organisations WHERE name = 'Acme'), 'Carol Member', 'carol@acme.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'member');

INSERT INTO notes (tenant_id, created_by, title, content, is_pinned) VALUES
  ((SELECT max(id) FROM organisations WHERE name = 'Acme'), (SELECT id FROM users WHERE email = 'alice@acme.test'), 'Q3 roadmap', 'Ship the billing page, fix onboarding emails, plan the Q4 launch.', TRUE),
  ((SELECT max(id) FROM organisations WHERE name = 'Acme'), (SELECT id FROM users WHERE email = 'bob@acme.test'),   'Meeting notes', 'Weekly sync: discussed hiring and the customer feedback backlog.', FALSE);

-- ---------- Globex (Pro) ----------
INSERT INTO organisations (name, plan) VALUES ('Globex', 'pro');

INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), 'Grace Admin',  'grace@globex.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'admin'),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), 'Henry Member', 'henry@globex.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'member'),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), 'Irene Member', 'irene@globex.test', '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', 'member');

INSERT INTO notes (tenant_id, created_by, title, content, is_pinned) VALUES
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), (SELECT id FROM users WHERE email = 'grace@globex.test'), 'Security checklist', 'Rotate API keys, review access logs, enable 2FA for all admins.', TRUE),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), (SELECT id FROM users WHERE email = 'henry@globex.test'), 'Product ideas', 'Templates, shared folders, and a mobile app.', FALSE),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), (SELECT id FROM users WHERE email = 'grace@globex.test'), 'Hiring plan', 'Two engineers and one designer before the end of the year.', FALSE),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), (SELECT id FROM users WHERE email = 'henry@globex.test'), 'Customer call', 'Asked for CSV export and single sign-on.', FALSE),
  ((SELECT max(id) FROM organisations WHERE name = 'Globex'), (SELECT id FROM users WHERE email = 'grace@globex.test'), 'Launch checklist', 'Docs, pricing page, status page, support inbox.', FALSE);
