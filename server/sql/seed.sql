-- Demo data: two customer organisations (1 admin + 2 members each) plus the
-- platform owner (super admin) in an internal "Notes Platform HQ" organisation.
--   Acme   -> Free plan (2 of 3 notes used)
--   Globex -> Pro plan
-- All demo users share the password:  Password123!
-- (the hash below is the bcrypt hash of that password)
--
-- Run after schema.sql:  mysql -u root -p < sql/seed.sql
-- Safe to re-run: it removes the two demo organisations first (users and notes
-- are deleted automatically through ON DELETE CASCADE).

USE notes_platform;

DELETE FROM organisations WHERE name IN ('Acme', 'Globex', 'Notes Platform HQ');

SET @pw = '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS';

-- ---------- Notes Platform HQ (internal organisation of the platform owner) ----------
-- The platform admin still needs a home organisation (users.tenant_id is required),
-- but it is NOT a member of Acme or Globex, and admin routes never read note content.
-- is_platform_admin can only be set here or with scripts/makePlatformAdmin.js.
INSERT INTO organisations (name, plan) VALUES ('Notes Platform HQ', 'pro');
SET @hq = LAST_INSERT_ID();

INSERT INTO users (tenant_id, name, email, password_hash, role, is_platform_admin) VALUES
  (@hq, 'Platform Owner', 'owner@notesplatform.test', @pw, 'admin', TRUE);

-- ---------- Acme (Free) ----------
INSERT INTO organisations (name, plan) VALUES ('Acme', 'free');
SET @acme = LAST_INSERT_ID();

INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  (@acme, 'Alice Admin',  'alice@acme.test', @pw, 'admin'),
  (@acme, 'Bob Member',   'bob@acme.test',   @pw, 'member'),
  (@acme, 'Carol Member', 'carol@acme.test', @pw, 'member');

SET @alice = (SELECT id FROM users WHERE email = 'alice@acme.test');
SET @bob   = (SELECT id FROM users WHERE email = 'bob@acme.test');

INSERT INTO notes (tenant_id, created_by, title, content, is_pinned) VALUES
  (@acme, @alice, 'Q3 roadmap', 'Ship the billing page, fix onboarding emails, plan the Q4 launch.', TRUE),
  (@acme, @bob,   'Meeting notes', 'Weekly sync: discussed hiring and the customer feedback backlog.', FALSE);

-- ---------- Globex (Pro) ----------
INSERT INTO organisations (name, plan) VALUES ('Globex', 'pro');
SET @globex = LAST_INSERT_ID();

INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES
  (@globex, 'Grace Admin',  'grace@globex.test', @pw, 'admin'),
  (@globex, 'Henry Member', 'henry@globex.test', @pw, 'member'),
  (@globex, 'Irene Member', 'irene@globex.test', @pw, 'member');

SET @grace = (SELECT id FROM users WHERE email = 'grace@globex.test');
SET @henry = (SELECT id FROM users WHERE email = 'henry@globex.test');

INSERT INTO notes (tenant_id, created_by, title, content, is_pinned) VALUES
  (@globex, @grace, 'Security checklist', 'Rotate API keys, review access logs, enable 2FA for all admins.', TRUE),
  (@globex, @henry, 'Product ideas', 'Templates, shared folders, and a mobile app.', FALSE),
  (@globex, @grace, 'Hiring plan', 'Two engineers and one designer before the end of the year.', FALSE),
  (@globex, @henry, 'Customer call', 'Asked for CSV export and single sign-on.', FALSE),
  (@globex, @grace, 'Launch checklist', 'Docs, pricing page, status page, support inbox.', FALSE);
