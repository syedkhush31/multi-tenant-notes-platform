-- Demo data: two customer organisations plus the platform owner (super admin) in an
-- internal "Notes Platform HQ" organisation. All companies and people are made up.
--   Juniper Studio -> Pro plan, 1 admin + 3 members, 15 notes
--   Oakline Books  -> Free plan, 1 admin + 1 member, 2 of 3 notes used
-- All demo users share the password:  Password123!
-- (the hash below is the bcrypt hash of that password)
--
-- Run after schema.sql:  psql -U postgres -d notes_platform -f sql/seed.sql
-- Safe to re-run: it removes the demo organisations first (users and notes
-- are deleted automatically through ON DELETE CASCADE).

DELETE FROM organisations WHERE name IN ('Juniper Studio', 'Oakline Books', 'Notes Platform HQ');

-- The platform admin still needs a home organisation (users.tenant_id is required),
-- but it is NOT a member of the others, and admin routes never read note content.
-- is_platform_admin can only be set here or with scripts/makePlatformAdmin.js.
INSERT INTO organisations (name, plan, created_at) VALUES
  ('Notes Platform HQ', 'pro',  NOW() - INTERVAL '120 days'),
  ('Juniper Studio',    'pro',  NOW() - INTERVAL '96 days'),
  ('Oakline Books',     'free', NOW() - INTERVAL '41 days');

INSERT INTO users (tenant_id, name, email, password_hash, role, is_platform_admin, created_at)
SELECT o.id, u.name, u.email, '$2b$10$QYrMnPwx1VAaGkNs74UccOwxfcMALe7vCjkn1dI.AIcJ4VsVZFyCS', u.role, u.is_owner, o.created_at + u.joined
FROM (VALUES
  ('Notes Platform HQ', 'Platform Owner', 'owner@notesplatform.test', 'admin',  TRUE,  INTERVAL '0 days'),
  ('Juniper Studio',    'Sara Haddad',    'sara@juniper.test',        'admin',  FALSE, INTERVAL '0 days'),
  ('Juniper Studio',    'Omar Farouk',    'omar@juniper.test',        'member', FALSE, INTERVAL '1 day'),
  ('Juniper Studio',    'Lina Aziz',      'lina@juniper.test',        'member', FALSE, INTERVAL '3 days'),
  ('Juniper Studio',    'Daniel Reed',    'daniel@juniper.test',      'member', FALSE, INTERVAL '20 days'),
  ('Oakline Books',     'Nadia Rahman',   'nadia@oakline.test',       'admin',  FALSE, INTERVAL '0 days'),
  ('Oakline Books',     'Tom Ellis',      'tom@oakline.test',         'member', FALSE, INTERVAL '2 days')
) AS u (org, name, email, role, is_owner, joined)
JOIN organisations o ON o.name = u.org
ORDER BY u.joined;

INSERT INTO notes (tenant_id, created_by, title, content, is_pinned, created_at, updated_at)
SELECT u.tenant_id, u.id, n.title, n.content, n.pinned, NOW() - n.age - INTERVAL '3 hours', NOW() - n.age
FROM (VALUES
-- ---------- Juniper Studio: a small web design studio ----------
('sara@juniper.test', TRUE, INTERVAL '2 hours', 'Najd Coffee website: launch checklist',
'Launch is set for Sunday, 9 in the morning.

[x] Final copy approved by Huda
[x] Menu photos compressed
[x] Redirects from the old site
[ ] Test the booking form on a phone
[ ] Turn on analytics
[ ] Send Huda the login details

If the booking form fails, launch without it and link to WhatsApp.'),
('omar@juniper.test', TRUE, INTERVAL '1 day', 'Who to call when a client site is down',
'1. Check the hosting status page first.
2. Roll back to the last deployment. It takes about a minute.
3. Tell the client what we know, even if it is not fixed yet.

Omar covers weekdays, Daniel covers weekends.'),
('lina@juniper.test', FALSE, INTERVAL '5 hours', 'Call with Huda, Najd Coffee',
'She likes the darker green and wants the opening hours higher on the page.

Decisions:
- One invoice per branch, not one for all three
- Arabic version goes live two weeks after English
- She sends the Jeddah branch photos by Thursday'),
('sara@juniper.test', FALSE, INTERVAL '1 day 4 hours', 'Weekly planning',
'Must finish: Najd Coffee launch, Tariq Dental wireframes.
Nice to finish: our own case study page.

Lina is away on Wednesday. Daniel takes her review slot.'),
('daniel@juniper.test', FALSE, INTERVAL '2 days', 'Why the gallery page was slow',
'The page loaded 14 full-size photos at once, about 22 MB.

Fix: serve WebP at three sizes and load the images below the fold later. The page is now 1.8 MB and opens in under two seconds on 4G.

Do this from the start on the next photo-heavy site.'),
('omar@juniper.test', FALSE, INTERVAL '3 days', 'Tariq Dental: what they asked for',
'- Online booking with a choice of dentist
- Prices visible without calling
- A page for each of the 6 treatments
- Insurance list that reception can edit

Budget is approved for the first three. The insurance list moves to phase two.'),
('lina@juniper.test', FALSE, INTERVAL '4 days', 'Colours and type for Tariq Dental',
'Sand background, deep teal for buttons, coral only for errors.
Headings in Marcellus, body in Source Sans.

Teal on sand passes contrast at 5.9 to 1. Coral on sand does not, so never use it for text.'),
('sara@juniper.test', FALSE, INTERVAL '6 days', 'Interview questions, junior designer',
'1. Show us one project that went wrong. What did you change after?
2. Here is a cluttered form. What would you remove first?
3. How do you tell a client no?

Leave ten minutes for their questions. Reply to everyone within three days.'),
('daniel@juniper.test', FALSE, INTERVAL '8 days', 'Domain and hosting renewals',
'najdcoffee.example renews in March
tariqdental.example renews in June
Our own domain renews in September

Clients pay for their own domains. We send a reminder 30 days before.'),
('omar@juniper.test', FALSE, INTERVAL '11 days', 'Accessibility check before every handover',
'- Tab through the whole page. Can you always see where you are?
- Zoom to 200%. Does anything overlap?
- Turn images off. Does the page still make sense?
- Every form field has a visible label
- Text contrast is at least 4.5 to 1'),
('sara@juniper.test', FALSE, INTERVAL '15 days', 'Pricing for small sites',
'One page: 3 working days
Up to five pages: 8 working days
Online booking: add 3 days
Second language: add 40% of the page time

Always quote a range, and write down what is not included.'),
('lina@juniper.test', FALSE, INTERVAL '19 days', 'Photo shoot packing list',
'Two batteries, the 35 mm lens, reflector, grey card, white tablecloth, tape.

Shoot drinks before 11 in the morning. The light in the Riyadh branch turns yellow after noon.'),
('daniel@juniper.test', FALSE, INTERVAL '24 days', 'Setting up a new laptop',
'Install Git, Node and the editor, then ask Omar for access to the repositories.

The first run takes about 15 minutes. If the build fails, check the Node version before anything else.'),
('omar@juniper.test', FALSE, INTERVAL '33 days', 'What we learned from the Al Noor project',
'Went well: weekly demos, one contact person on their side.
Went badly: we started building before the content was ready and redid four pages.

From now on, no build starts without final text for the home page.'),
('sara@juniper.test', FALSE, INTERVAL '47 days', 'Books worth lending',
'Refactoring UI (Daniel has it)
Don''t Make Me Think (on the shelf)
The Elements of Typographic Style (Lina has it)'),
-- ---------- Oakline Books: a small bookshop ----------
('nadia@oakline.test', TRUE, INTERVAL '1 day', 'Order for next month',
'More copies of the picture books, they sold out twice. Fewer desk calendars, 18 are still in the back room.'),
('tom@oakline.test', FALSE, INTERVAL '5 days', 'Saturday reading hour',
'Starts at 11 with room for 15 children. Move the display table on Friday evening.')
) AS n (email, pinned, age, title, content)
JOIN users u ON u.email = n.email
ORDER BY n.age DESC;
