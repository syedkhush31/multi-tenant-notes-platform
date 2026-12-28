// Forgot / reset password.
const crypto = require('crypto');
const mailer = require('../src/utils/mailer');
const { request, app, pool, createOrg } = require('./helpers');

afterAll(() => pool.end());

let mailSpy;
beforeEach(() => { mailSpy = jest.spyOn(mailer, 'sendMail').mockResolvedValue(); });
afterEach(() => mailSpy.mockRestore());

const forgot = (email) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token, password) => request(app).post('/api/auth/reset-password').send({ token, password });
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

// Pulls the token out of the link that "would have been emailed".
function lastToken() {
  const calls = mailSpy.mock.calls;
  const text = calls[calls.length - 1][0].text;
  return text.match(/token=([0-9a-f]+)/)[1];
}

describe('forgot-password', () => {
  test('same status and body for an existing, unknown and malformed email', async () => {
    const org = await createOrg('Forgot');
    const existing = await forgot(org.email);
    const unknown = await forgot('nobody-here@example.test');
    const malformed = await forgot('not-an-email');
    const missing = await request(app).post('/api/auth/forgot-password').send({});
    for (const r of [unknown, malformed, missing]) {
      expect(r.status).toBe(existing.status);
      expect(r.body).toEqual(existing.body);
    }
    expect(existing.status).toBe(200);
    expect(existing.body.message).toBe('If an account exists, a reset link has been sent');
  });

  test('an email is sent only for a real account', async () => {
    const org = await createOrg('Mail');
    await forgot('nobody-here@example.test');
    expect(mailSpy).not.toHaveBeenCalled();
    await forgot(org.email);
    expect(mailSpy).toHaveBeenCalledTimes(1);
    expect(mailSpy.mock.calls[0][0].to).toBe(org.email);
    expect(mailSpy.mock.calls[0][0].text).toContain('/reset-password?token=');
  });

  test('the token is stored only as a SHA-256 hash, never in plain text', async () => {
    const org = await createOrg('Hashed');
    await forgot(org.email);
    const token = lastToken();
    const [rows] = await pool.query('SELECT * FROM password_resets WHERE user_id = ?', [org.user.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).toHaveLength(64);
    expect(rows[0].token_hash).toBe(crypto.createHash('sha256').update(token).digest('hex'));
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(rows[0].used_at).toBeNull();
  });

  test('the link expires 30 minutes after creation', async () => {
    const org = await createOrg('Expiry');
    await forgot(org.email);
    const [[row]] = await pool.query(
      'SELECT ROUND(EXTRACT(EPOCH FROM expires_at - NOW()) / 60)::int AS minutes FROM password_resets WHERE user_id = ?',
      [org.user.id]
    );
    expect(row.minutes).toBeGreaterThanOrEqual(29);
    expect(row.minutes).toBeLessThanOrEqual(30);
  });

  test('a mail failure does not change the response', async () => {
    mailSpy.mockRejectedValue(new Error('smtp down'));
    const org = await createOrg('MailFail');
    const res = await forgot(org.email);
    expect(res.status).toBe(200);
  });

  test('suspended organisations get the same answer but no email', async () => {
    const org = await createOrg('SuspForgot');
    await pool.query("UPDATE organisations SET status = 'suspended' WHERE id = ?", [org.user.tenantId]);
    const res = await forgot(org.email);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('If an account exists, a reset link has been sent');
    expect(mailSpy).not.toHaveBeenCalled();
  });
});

describe('reset-password', () => {
  test('a valid link sets the new password; the old one stops working', async () => {
    const org = await createOrg('Reset');
    await forgot(org.email);
    const res = await reset(lastToken(), 'brand-new-pass-1');
    expect(res.status).toBe(200);
    expect((await login(org.email, 'password123')).status).toBe(401);
    expect((await login(org.email, 'brand-new-pass-1')).status).toBe(200);
  });

  test('the new password is stored as a bcrypt hash', async () => {
    const org = await createOrg('ResetHash');
    await forgot(org.email);
    await reset(lastToken(), 'brand-new-pass-1');
    const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [org.user.id]);
    expect(u.password_hash).toMatch(/^\$2[aby]\$/);
  });

  test('a link works only once', async () => {
    const org = await createOrg('Once');
    await forgot(org.email);
    const token = lastToken();
    expect((await reset(token, 'first-new-pass-1')).status).toBe(200);
    const again = await reset(token, 'second-new-pass-2');
    expect(again.status).toBe(400);
    expect(again.body.message).toBe('This reset link is invalid or has expired');
    expect((await login(org.email, 'first-new-pass-1')).status).toBe(200); // not overwritten
  });

  test('a newer link invalidates the older one', async () => {
    const org = await createOrg('Newer');
    await forgot(org.email);
    const older = lastToken();
    await forgot(org.email);
    const newer = lastToken();
    expect(older).not.toBe(newer);
    expect((await reset(older, 'whatever-pass-1')).status).toBe(400);
    expect((await reset(newer, 'whatever-pass-1')).status).toBe(200);
  });

  test('an expired link is rejected', async () => {
    const org = await createOrg('Expired');
    await forgot(org.email);
    const token = lastToken();
    await pool.query("UPDATE password_resets SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = ?", [org.user.id]);
    const res = await reset(token, 'whatever-pass-1');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('This reset link is invalid or has expired');
    expect((await login(org.email, 'password123')).status).toBe(200); // password unchanged
  });

  test('a wrong or missing token is rejected', async () => {
    expect((await reset('0'.repeat(64), 'whatever-pass-1')).status).toBe(400);
    expect((await reset('garbage', 'whatever-pass-1')).status).toBe(400);
    expect((await reset(undefined, 'whatever-pass-1')).status).toBe(400);
  });

  test('the stored hash itself cannot be used as a token', async () => {
    const org = await createOrg('HashAsToken');
    await forgot(org.email);
    const [[row]] = await pool.query('SELECT token_hash FROM password_resets WHERE user_id = ?', [org.user.id]);
    expect((await reset(row.token_hash, 'whatever-pass-1')).status).toBe(400);
  });

  test('a too-short new password is rejected and the link stays usable', async () => {
    const org = await createOrg('Short');
    await forgot(org.email);
    const token = lastToken();
    expect((await reset(token, 'short')).status).toBe(400);
    expect((await reset(token, 'long-enough-pass-1')).status).toBe(200);
  });

  test('a suspended organisation cannot reset a password', async () => {
    const org = await createOrg('SuspReset');
    await forgot(org.email);
    const token = lastToken();
    await pool.query("UPDATE organisations SET status = 'suspended' WHERE id = ?", [org.user.tenantId]);
    const res = await reset(token, 'whatever-pass-1');
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Organisation suspended');
    await pool.query("UPDATE organisations SET status = 'active' WHERE id = ?", [org.user.tenantId]);
    expect((await login(org.email, 'password123')).status).toBe(200);
  });

  test('two simultaneous uses of one link: exactly one wins', async () => {
    const org = await createOrg('Race');
    await forgot(org.email);
    const token = lastToken();
    const results = await Promise.all([reset(token, 'racer-pass-one-1'), reset(token, 'racer-pass-two-2')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  test('responses use the standard envelope', async () => {
    const res = await reset('bad', 'whatever-pass-1');
    expect(res.body).toEqual({ success: false, message: expect.any(String), data: null });
  });
});
