// Forced password change for admin-created users, change-password, and the rate-limit message.
const express = require('express');
const { request, app, pool, createOrg, addMember, auth } = require('./helpers');
const { makeLimiter, TOO_MANY } = require('../src/middleware/rateLimit');

afterAll(() => pool.end());

const flagOf = async (id) => (await pool.query('SELECT must_change_password FROM users WHERE id = ?', [id]))[0][0].must_change_password;
const change = (who, currentPassword, newPassword) =>
  request(app).post('/api/auth/change-password').set(auth(who)).send({ currentPassword, newPassword });

describe('forced password change (users created on the Team page)', () => {
  let admin, newbie;
  beforeAll(async () => {
    admin = await createOrg('Forced');
    newbie = await addMember(admin, 'newbie', { forceChange: true });
  });

  test('a user created by an admin has must_change_password = true', async () => {
    expect(await flagOf(newbie.user.id)).toBe(1);
    expect(newbie.user.mustChangePassword).toBe(true);
  });

  test('signup users and the admin themselves are not forced', async () => {
    expect(admin.user.mustChangePassword).toBe(false);
    expect(await flagOf(admin.user.id)).toBe(0);
  });

  test.each([
    ['get', '/api/notes'],
    ['post', '/api/notes'],
    ['get', '/api/organisation'],
    ['get', '/api/users'],
    ['get', '/api/admin/stats'],
  ])('%s %s returns 403 PASSWORD_CHANGE_REQUIRED', async (method, url) => {
    const res = await request(app)[method](url).set(auth(newbie)).send({ title: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('You must change your password before continuing');
    expect(res.body.data).toEqual({ code: 'PASSWORD_CHANGE_REQUIRED' });
  });

  test('/me still works and reports the flag (so the UI can redirect)', async () => {
    const res = await request(app).get('/api/auth/me').set(auth(newbie));
    expect(res.status).toBe(200);
    expect(res.body.data.mustChangePassword).toBe(true);
  });

  test('changing the password unlocks the API', async () => {
    const res = await change(newbie, 'password123', 'my-own-password-1');
    expect(res.status).toBe(200);
    expect(await flagOf(newbie.user.id)).toBe(0);
    expect((await request(app).get('/api/notes').set(auth(newbie))).status).toBe(200);
    // the temporary password no longer logs in, the new one does
    expect((await request(app).post('/api/auth/login').send({ email: newbie.email, password: 'password123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: newbie.email, password: 'my-own-password-1' })).status).toBe(200);
  });
});

describe('change-password', () => {
  test('the public demo account keeps its password', async () => {
    const demo = await createOrg('Demo');
    process.env.VITE_DEMO_EMAIL = demo.email;
    try {
      const res = await change(demo, 'password123', 'taken-over-1');
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('The password of the demo account cannot be changed');
    } finally {
      delete process.env.VITE_DEMO_EMAIL;
    }
    expect((await request(app).post('/api/auth/login').send({ email: demo.email, password: 'password123' })).status).toBe(200);
  });

  test('wrong current password -> 400 and nothing changes', async () => {
    const org = await createOrg('ChangeWrong');
    const res = await change(org, 'not-my-password', 'another-pass-123');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Current password is incorrect');
    expect((await request(app).post('/api/auth/login').send({ email: org.email, password: 'password123' })).status).toBe(200);
  });

  test('correct current password changes it (stored as a bcrypt hash)', async () => {
    const org = await createOrg('ChangeOk');
    expect((await change(org, 'password123', 'another-pass-123')).status).toBe(200);
    const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [org.user.id]);
    expect(u.password_hash).toMatch(/^\$2[aby]\$/);
    expect((await request(app).post('/api/auth/login').send({ email: org.email, password: 'password123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: org.email, password: 'another-pass-123' })).status).toBe(200);
  });

  test('new password shorter than 8 characters -> 400', async () => {
    const org = await createOrg('ChangeShort');
    expect((await change(org, 'password123', 'short')).status).toBe(400);
  });

  test('new password equal to the current one -> 400', async () => {
    const org = await createOrg('ChangeSame');
    expect((await change(org, 'password123', 'password123')).status).toBe(400);
  });

  test('requires a login', async () => {
    const res = await request(app).post('/api/auth/change-password').send({ currentPassword: 'a', newPassword: 'b' });
    expect(res.status).toBe(401);
  });

  test("only changes the caller's own password", async () => {
    const a = await createOrg('OwnA');
    const b = await createOrg('OwnB');
    await change(a, 'password123', 'a-new-password-1');
    expect((await request(app).post('/api/auth/login').send({ email: b.email, password: 'password123' })).status).toBe(200);
  });
});

describe('rate limit message', () => {
  test('answers 429 with the standard JSON envelope and a clear message', async () => {
    const tiny = express();
    tiny.use('/limited', makeLimiter(2));
    tiny.post('/limited', (req, res) => res.json({ success: true, message: 'ok', data: null }));

    await request(tiny).post('/limited');
    await request(tiny).post('/limited');
    const res = await request(tiny).post('/limited');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ success: false, message: 'Too many attempts. Try again in 15 minutes.', data: null });
    expect(TOO_MANY).toBe('Too many attempts. Try again in 15 minutes.');
  });
});
