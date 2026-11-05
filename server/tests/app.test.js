// Auth, roles, plans, and response-shape tests.
const { request, app, pool, createOrg, addMember, auth, createNote, upgrade } = require('./helpers');

afterAll(() => pool.end());

const expectShape = (body) => {
  expect(body).toHaveProperty('success');
  expect(body).toHaveProperty('message');
  expect(body).toHaveProperty('data');
};

describe('auth', () => {
  test('signup creates an organisation and an admin', async () => {
    const org = await createOrg('Signup');
    expect(org.user.role).toBe('admin');
    const [rows] = await pool.query('SELECT plan FROM organisations WHERE id = ?', [org.user.tenantId]);
    expect(rows[0].plan).toBe('free');
  });

  test('password is stored hashed, never plain', async () => {
    const org = await createOrg('Hash');
    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [org.user.id]);
    expect(rows[0].password_hash).not.toBe('password123');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  test('responses never contain password_hash', async () => {
    const org = await createOrg('NoHash');
    const res = await request(app).get('/api/auth/me').set(auth(org));
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  test('duplicate email is rejected (409)', async () => {
    const org = await createOrg('Dup');
    const res = await request(app).post('/api/auth/signup').send({
      organisationName: 'Other', name: 'x', email: org.email, password: 'password123',
    });
    expect(res.status).toBe(409);
    expectShape(res.body);
  });

  test('login works, wrong password fails with a generic message', async () => {
    const org = await createOrg('Login');
    const ok = await request(app).post('/api/auth/login').send({ email: org.email, password: 'password123' });
    expect(ok.status).toBe(200);
    const bad = await request(app).post('/api/auth/login').send({ email: org.email, password: 'wrongwrong' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@x.test', password: 'wrongwrong' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  test('short password is rejected (400)', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      organisationName: 'S', name: 'x', email: 'short@x.test', password: '123',
    });
    expect(res.status).toBe(400);
  });
});

describe('roles', () => {
  test('member cannot list/add users, change roles or upgrade (403)', async () => {
    const admin = await createOrg('Roles');
    const member = await addMember(admin);
    expect((await request(app).get('/api/users').set(auth(member))).status).toBe(403);
    expect(
      (await request(app).post('/api/users').set(auth(member)).send({ name: 'x', email: 'a@b.co', password: 'password123' })).status
    ).toBe(403);
    expect(
      (await request(app).patch(`/api/users/${admin.user.id}/role`).set(auth(member)).send({ role: 'member' })).status
    ).toBe(403);
    expect((await request(app).post('/api/organisation/upgrade').set(auth(member))).status).toBe(403);
  });

  test('member CAN manage notes', async () => {
    const admin = await createOrg('MemberNotes');
    const member = await addMember(admin);
    const note = await createNote(member, 'by member');
    expect(note.title).toBe('by member');
  });

  test('admin can promote a member; role change applies immediately', async () => {
    const admin = await createOrg('Promote');
    const member = await addMember(admin);
    const res = await request(app).patch(`/api/users/${member.user.id}/role`).set(auth(admin)).send({ role: 'admin' });
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/users').set(auth(member))).status).toBe(200);
  });

  test('the last admin cannot be demoted', async () => {
    const admin = await createOrg('LastAdmin');
    const res = await request(app).patch(`/api/users/${admin.user.id}/role`).set(auth(admin)).send({ role: 'member' });
    expect(res.status).toBe(400);
  });
});

describe('plans', () => {
  test('free plan blocks the 4th note; pro is unlimited', async () => {
    const admin = await createOrg('Plan');
    for (let i = 1; i <= 3; i++) {
      expect((await request(app).post('/api/notes').set(auth(admin)).send({ title: `n${i}` })).status).toBe(201);
    }
    const blocked = await request(app).post('/api/notes').set(auth(admin)).send({ title: 'n4' });
    expect(blocked.status).toBe(403);
    expectShape(blocked.body);

    await upgrade(admin);
    expect((await request(app).post('/api/notes').set(auth(admin)).send({ title: 'n4' })).status).toBe(201);
  });

  test("another org's notes do not count toward my limit", async () => {
    const a = await createOrg('CountA');
    const b = await createOrg('CountB');
    for (let i = 0; i < 3; i++) await createNote(a, `a${i}`);
    expect((await request(app).post('/api/notes').set(auth(b)).send({ title: 'b1' })).status).toBe(201);
  });

  test('simultaneous creates cannot exceed the free limit', async () => {
    const admin = await createOrg('Race');
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => request(app).post('/api/notes').set(auth(admin)).send({ title: `r${i}` }))
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
  });
});

describe('notes features', () => {
  test('create, edit, search, pin (pinned sorts first), delete', async () => {
    const admin = await createOrg('Feat');
    const first = await createNote(admin, 'Groceries', 'milk eggs');
    await createNote(admin, 'Ideas', 'build app');

    const edit = await request(app).put(`/api/notes/${first.id}`).set(auth(admin)).send({ title: 'Shopping', content: 'milk' });
    expect(edit.body.data.title).toBe('Shopping');

    const search = await request(app).get('/api/notes?search=shopping').set(auth(admin));
    expect(search.body.data).toHaveLength(1);

    await request(app).patch(`/api/notes/${first.id}/pin`).set(auth(admin));
    const list = await request(app).get('/api/notes').set(auth(admin));
    expect(list.body.data[0].id).toBe(first.id);
    expect(list.body.data[0].is_pinned).toBe(1);

    const del = await request(app).delete(`/api/notes/${first.id}`).set(auth(admin));
    expect(del.status).toBe(200);
    expectShape(del.body);
  });

  test('every response uses { success, message, data }', async () => {
    const admin = await createOrg('Shape');
    const responses = [
      await request(app).get('/api/notes'),                       // 401
      await request(app).get('/api/notes/abc').set(auth(admin)),   // 404
      await request(app).get('/api/nope'),                        // 404
      await request(app).post('/api/notes').set(auth(admin)).send({}), // 400
      await request(app).get('/api/organisation').set(auth(admin)),   // 200
    ];
    responses.forEach((r) => expectShape(r.body));
  });
});
