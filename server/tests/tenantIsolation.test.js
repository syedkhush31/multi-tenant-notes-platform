// THE CORE SECURITY TESTS: prove one organisation cannot touch another's data.
const { request, app, pool, createOrg, addMember, auth, createNote } = require('./helpers');

afterAll(() => pool.end());

describe('tenant isolation', () => {
  let orgA, orgB, noteA;

  beforeAll(async () => {
    orgA = await createOrg('Alpha');
    orgB = await createOrg('Beta');
    noteA = await createNote(orgA, 'Alpha secret plan', 'launch codes ZEBRA42');
    await createNote(orgB, 'Beta note', 'nothing to see');
  });

  // Reads the note straight from the DB to prove it is untouched.
  async function dbNote() {
    const [rows] = await pool.query('SELECT * FROM notes WHERE id = ?', [noteA.id]);
    return rows[0];
  }

  test("user from org B cannot READ org A's note by id (404)", async () => {
    const res = await request(app).get(`/api/notes/${noteA.id}`).set(auth(orgB));
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('ZEBRA42');
  });

  test("user from org B cannot EDIT org A's note (404, DB unchanged)", async () => {
    const res = await request(app)
      .put(`/api/notes/${noteA.id}`)
      .set(auth(orgB))
      .send({ title: 'HACKED', content: 'HACKED' });
    expect(res.status).toBe(404);
    const row = await dbNote();
    expect(row.title).toBe('Alpha secret plan');
    expect(row.content).toBe('launch codes ZEBRA42');
  });

  test("user from org B cannot DELETE org A's note (404, row still exists)", async () => {
    const res = await request(app).delete(`/api/notes/${noteA.id}`).set(auth(orgB));
    expect(res.status).toBe(404);
    expect(await dbNote()).toBeDefined();
  });

  test("user from org B cannot PIN org A's note", async () => {
    const res = await request(app).patch(`/api/notes/${noteA.id}/pin`).set(auth(orgB));
    expect(res.status).toBe(404);
    expect((await dbNote()).is_pinned).toBe(0);
  });

  test("org B's list never contains org A's notes", async () => {
    const res = await request(app).get('/api/notes').set(auth(orgB));
    expect(res.status).toBe(200);
    expect(res.body.data.map((n) => n.id)).not.toContain(noteA.id);
  });

  test("org B's SEARCH cannot find org A's note content", async () => {
    const res = await request(app).get('/api/notes?search=ZEBRA42').set(auth(orgB));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  test('search wildcards (%) do not leak other tenants notes', async () => {
    const res = await request(app).get('/api/notes?search=%25').set(auth(orgB));
    expect(res.body.data.every((n) => n.tenant_id === orgB.user.tenantId)).toBe(true);
  });

  test('a forged tenant_id in the create body is ignored', async () => {
    const res = await request(app)
      .post('/api/notes')
      .set(auth(orgB))
      .send({ title: 'Sneaky', content: 'x', tenant_id: orgA.user.tenantId, tenantId: orgA.user.tenantId });
    expect(res.status).toBe(201);
    expect(res.body.data.tenant_id).toBe(orgB.user.tenantId);
  });

  test('a forged tenant_id in the update body cannot move a note to another tenant', async () => {
    const own = await createNote(orgB, 'Mine', 'mine');
    await request(app)
      .put(`/api/notes/${own.id}`)
      .set(auth(orgB))
      .send({ title: 'Mine 2', content: 'mine', tenant_id: orgA.user.tenantId });
    const [rows] = await pool.query('SELECT tenant_id FROM notes WHERE id = ?', [own.id]);
    expect(rows[0].tenant_id).toBe(orgB.user.tenantId);
  });

  test('a tenant_id query parameter is ignored', async () => {
    const res = await request(app)
      .get(`/api/notes?tenant_id=${orgA.user.tenantId}`)
      .set(auth(orgB));
    expect(res.body.data.every((n) => n.tenant_id === orgB.user.tenantId)).toBe(true);
  });

  test("admin of org B cannot change the role of org A's user", async () => {
    const res = await request(app)
      .patch(`/api/users/${orgA.user.id}/role`)
      .set(auth(orgB))
      .send({ role: 'member' });
    expect(res.status).toBe(404);
    const [rows] = await pool.query('SELECT role FROM users WHERE id = ?', [orgA.user.id]);
    expect(rows[0].role).toBe('admin');
  });

  test("org B's user list does not include org A's users", async () => {
    const res = await request(app).get('/api/users').set(auth(orgB));
    expect(res.body.data.map((u) => u.id)).not.toContain(orgA.user.id);
  });

  test("org B's admin cannot upgrade org A (upgrade only affects own org)", async () => {
    await request(app).post('/api/organisation/upgrade').set(auth(orgB));
    const [rows] = await pool.query('SELECT plan FROM organisations WHERE id = ?', [orgA.user.tenantId]);
    expect(rows[0].plan).toBe('free');
  });

  test('a note in the same org IS visible to a colleague (control test)', async () => {
    const colleague = await addMember(orgA);
    const res = await request(app).get(`/api/notes/${noteA.id}`).set(auth(colleague));
    expect(res.status).toBe(200);
  });

  describe('token tampering', () => {
    const jwt = require('jsonwebtoken');

    test('no token -> 401', async () => {
      const res = await request(app).get('/api/notes');
      expect(res.status).toBe(401);
    });

    test('garbage token -> 401', async () => {
      const res = await request(app).get('/api/notes').set('Authorization', 'Bearer abc.def.ghi');
      expect(res.status).toBe(401);
    });

    test("token re-signed with wrong secret claiming org A's tenant -> 401", async () => {
      const forged = jwt.sign(
        { userId: orgB.user.id, tenantId: orgA.user.tenantId, role: 'admin' },
        'not-the-real-secret'
      );
      const res = await request(app).get('/api/notes').set('Authorization', `Bearer ${forged}`);
      expect(res.status).toBe(401);
    });

    test("validly signed token whose tenant doesn't match the user's real tenant -> 401", async () => {
      const mismatched = jwt.sign(
        { userId: orgB.user.id, tenantId: orgA.user.tenantId, role: 'admin' },
        process.env.JWT_SECRET
      );
      const res = await request(app).get('/api/notes').set('Authorization', `Bearer ${mismatched}`);
      expect(res.status).toBe(401);
    });

    test('unsigned token (alg none) -> 401', async () => {
      const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
      const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ userId: orgA.user.id, tenantId: orgA.user.tenantId })}.`;
      const res = await request(app).get('/api/notes').set('Authorization', `Bearer ${none}`);
      expect(res.status).toBe(401);
    });
  });
});
