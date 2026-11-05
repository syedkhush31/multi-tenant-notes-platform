// Platform admin (super admin): access control, privacy, suspension and audit log.
const jwt = require('jsonwebtoken');
const { request, app, pool, createOrg, addMember, auth, createNote, upgrade } = require('./helpers');

afterAll(() => pool.end());

// The flag can ONLY be set in the database, so tests set it directly there,
// exactly like seed.sql / makePlatformAdmin.js do.
async function makePlatformAdmin(who) {
  await pool.query('UPDATE users SET is_platform_admin = TRUE WHERE id = ?', [who.user.id]);
}
// supertest breaks on .send(undefined), so only send a body when there is one.
const call = (method, url, who, body) => {
  let r = request(app)[method](url);
  if (who) r = r.set(auth(who));
  return body ? r.send(body) : r;
};
const flagOf = async (id) => (await pool.query('SELECT is_platform_admin FROM users WHERE id = ?', [id]))[0][0].is_platform_admin;

// Every row has 3 entries (body may be null): with 2, jest passes its done-callback as the 3rd argument.
const ADMIN_ROUTES = [
  ['get', '/api/admin/stats', null],
  ['get', '/api/admin/organisations', null],
  ['get', '/api/admin/audit-log', null],
  ['patch', '/api/admin/organisations/1/plan', { plan: 'pro' }],
  ['patch', '/api/admin/organisations/1/suspend', { suspended: true }],
];

describe('platform admin access control', () => {
  let orgAdmin, member, owner;
  beforeAll(async () => {
    orgAdmin = await createOrg('AdminAccess');
    member = await addMember(orgAdmin);
    owner = await createOrg('HQ');
    await makePlatformAdmin(owner);
  });

  test.each(ADMIN_ROUTES)('org admin gets 403 on %s %s', async (method, url, body) => {
    const res = await call(method, url, orgAdmin, body);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test.each(ADMIN_ROUTES)('member gets 403 on %s %s', async (method, url, body) => {
    const res = await call(method, url, member, body);
    expect(res.status).toBe(403);
  });

  test.each(ADMIN_ROUTES)('no token gets 401 on %s %s', async (method, url, body) => {
    const res = await call(method, url, null, body);
    expect(res.status).toBe(401);
  });

  test('a token that merely CLAIMS isPlatformAdmin is not enough', async () => {
    const forged = jwt.sign(
      { userId: orgAdmin.user.id, tenantId: orgAdmin.user.tenantId, role: 'admin', isPlatformAdmin: true },
      process.env.JWT_SECRET
    );
    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(403);
  });

  test('platform admin can read stats', async () => {
    const res = await request(app).get('/api/admin/stats').set(auth(owner));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.organisations).toBeGreaterThanOrEqual(2);
    expect(d.freeOrganisations + d.proOrganisations).toBe(d.organisations);
    expect(d).toHaveProperty('users');
    expect(d).toHaveProperty('notes');
  });

  test('/me tells the UI whether the user is a platform admin', async () => {
    expect((await request(app).get('/api/auth/me').set(auth(owner))).body.data.isPlatformAdmin).toBe(true);
    expect((await request(app).get('/api/auth/me').set(auth(orgAdmin))).body.data.isPlatformAdmin).toBe(false);
  });
});

describe('is_platform_admin cannot be set through the API', () => {
  test('signup ignores is_platform_admin / isPlatformAdmin in the body', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      organisationName: 'Sneaky', name: 'Sneaky', email: `sneaky${Date.now()}@x.test`, password: 'password123',
      is_platform_admin: true, isPlatformAdmin: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.isPlatformAdmin).toBe(false);
    expect(await flagOf(res.body.data.user.id)).toBe(0);
    expect((await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${res.body.data.token}`)).status).toBe(403);
  });

  test('POST /api/users and PATCH role ignore the flag', async () => {
    const admin = await createOrg('NoEscalate');
    const email = `esc${Date.now()}@x.test`;
    const add = await request(app).post('/api/users').set(auth(admin))
      .send({ name: 'E', email, password: 'password123', role: 'member', is_platform_admin: true });
    expect(add.status).toBe(201);
    expect(await flagOf(add.body.data.id)).toBe(0);

    await request(app).patch(`/api/users/${add.body.data.id}/role`).set(auth(admin))
      .send({ role: 'admin', is_platform_admin: true });
    expect(await flagOf(add.body.data.id)).toBe(0);
    // an org admin can't promote themselves either
    await request(app).patch(`/api/users/${admin.user.id}/role`).set(auth(admin)).send({ role: 'admin', is_platform_admin: true });
    expect(await flagOf(admin.user.id)).toBe(0);
  });
});

describe('platform admin privacy', () => {
  test('organisations list has counts but never note titles or content', async () => {
    const owner = await createOrg('PrivacyHQ');
    await makePlatformAdmin(owner);
    const customer = await createOrg('Customer');
    await createNote(customer, 'TOP-SECRET-TITLE-XYZ', 'TOP-SECRET-CONTENT-XYZ');

    const res = await request(app).get('/api/admin/organisations').set(auth(owner));
    expect(res.status).toBe(200);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('TOP-SECRET');
    for (const org of res.body.data) {
      expect(org).not.toHaveProperty('title');
      expect(org).not.toHaveProperty('content');
      expect(org).toEqual(expect.objectContaining({ name: expect.any(String), plan: expect.any(String), status: expect.any(String) }));
    }
    const row = res.body.data.find((o) => o.id === customer.user.tenantId);
    expect(row.note_count).toBe(1);
    expect(row.user_count).toBe(1);
  });

  test("platform admin's normal notes routes only show their own organisation's notes", async () => {
    const owner = await createOrg('IsoHQ');
    await makePlatformAdmin(owner);
    const customer = await createOrg('IsoCustomer');
    const note = await createNote(customer, 'Customer note', 'private');
    const list = await request(app).get('/api/notes').set(auth(owner));
    expect(list.body.data).toHaveLength(0);
    expect((await request(app).get(`/api/notes/${note.id}`).set(auth(owner))).status).toBe(404);
  });
});

describe('plan changes, suspension and audit log', () => {
  let owner, customer, colleague, bystander;
  beforeAll(async () => {
    owner = await createOrg('ActionHQ');
    await makePlatformAdmin(owner);
    customer = await createOrg('Target');
    colleague = await addMember(customer);
    bystander = await createOrg('Bystander');
  });
  const orgId = () => customer.user.tenantId;

  test('platform admin can change a plan; invalid plan is 400; unknown org is 404', async () => {
    const ok = await request(app).patch(`/api/admin/organisations/${orgId()}/plan`).set(auth(owner)).send({ plan: 'pro' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.plan).toBe('pro');
    expect((await request(app).get('/api/organisation').set(auth(customer))).body.data.plan).toBe('pro');

    expect((await request(app).patch(`/api/admin/organisations/${orgId()}/plan`).set(auth(owner)).send({ plan: 'gold' })).status).toBe(400);
    expect((await request(app).patch('/api/admin/organisations/999999/plan').set(auth(owner)).send({ plan: 'free' })).status).toBe(404);
    await request(app).patch(`/api/admin/organisations/${orgId()}/plan`).set(auth(owner)).send({ plan: 'free' });
  });

  test('a suspended organisation is blocked on every request; others are unaffected', async () => {
    const sus = await request(app).patch(`/api/admin/organisations/${orgId()}/suspend`).set(auth(owner)).send({ suspended: true });
    expect(sus.status).toBe(200);
    expect(sus.body.data.status).toBe('suspended');

    for (const who of [customer, colleague]) {
      for (const [method, url] of [['get', '/api/notes'], ['get', '/api/auth/me'], ['get', '/api/organisation']]) {
        const res = await request(app)[method](url).set(auth(who));
        expect(res.status).toBe(403);
        expect(res.body.message).toBe('Organisation suspended');
      }
    }
    const login = await request(app).post('/api/auth/login').send({ email: customer.email, password: 'password123' });
    expect(login.status).toBe(403);
    expect(login.body.message).toBe('Organisation suspended');
    // wrong password must NOT reveal the suspension
    const wrong = await request(app).post('/api/auth/login').send({ email: customer.email, password: 'wrongwrong' });
    expect(wrong.status).toBe(401);

    expect((await request(app).get('/api/notes').set(auth(bystander))).status).toBe(200);

    const un = await request(app).patch(`/api/admin/organisations/${orgId()}/suspend`).set(auth(owner)).send({ suspended: false });
    expect(un.body.data.status).toBe('active');
    expect((await request(app).get('/api/notes').set(auth(customer))).status).toBe(200);
  });

  test('suspend needs a boolean, and the platform admin cannot suspend their own organisation', async () => {
    expect((await request(app).patch(`/api/admin/organisations/${orgId()}/suspend`).set(auth(owner)).send({ suspended: 'yes' })).status).toBe(400);
    const self = await request(app).patch(`/api/admin/organisations/${owner.user.tenantId}/suspend`).set(auth(owner)).send({ suspended: true });
    expect(self.status).toBe(400);
  });

  test('every platform-admin action is in the audit log', async () => {
    await upgrade(customer); // org admin upgrade is NOT a platform-admin action
    const res = await request(app).get('/api/admin/audit-log').set(auth(owner));
    expect(res.status).toBe(200);
    const mine = res.body.data.filter((e) => e.admin_email === owner.email && e.organisation_id === orgId());
    const actions = mine.map((e) => e.action);
    expect(actions).toEqual(expect.arrayContaining(['change_plan', 'suspend', 'unsuspend']));
    expect(mine[0]).toEqual(expect.objectContaining({ organisation_name: expect.any(String), details: expect.any(String), created_at: expect.anything() }));
    // Exactly 4 successful actions happened: plan->pro, plan->free, suspend, unsuspend.
    // Rejected requests (invalid plan, unknown org, self-suspend) must NOT be logged.
    const [[count]] = await pool.query('SELECT COUNT(*) AS c FROM audit_log WHERE admin_user_id = ?', [owner.user.id]);
    expect(count.c).toBe(4);
  });
});
