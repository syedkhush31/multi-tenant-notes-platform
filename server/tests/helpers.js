// Shared helpers for tests.
const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/db');

let counter = 0;

// Signs up a brand-new organisation and returns { token, user, orgName }.
async function createOrg(label = 'Org') {
  counter += 1;
  const email = `admin${counter}-${Date.now()}@${label.toLowerCase()}.test`;
  const res = await request(app).post('/api/auth/signup').send({
    organisationName: `${label} ${counter}`,
    name: `${label} Admin`,
    email,
    password: 'password123',
  });
  return { token: res.body.data.token, user: res.body.data.user, email };
}

// Admin adds a Member to their own org and logs that member in.
// Pass { forceChange: true } to keep the must_change_password flag (default: clear it,
// so most tests can use the member right away).
async function addMember(admin, label = 'member', { forceChange = false } = {}) {
  counter += 1;
  const email = `${label}${counter}-${Date.now()}@example.test`;
  await request(app)
    .post('/api/users')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: label, email, password: 'password123', role: 'member' });
  if (!forceChange) await pool.query('UPDATE users SET must_change_password = FALSE WHERE email = ?', [email]);
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return { token: res.body.data.token, user: res.body.data.user, email };
}

const auth = (who) => ({ Authorization: `Bearer ${who.token}` });

async function createNote(who, title = 'A note', content = 'body') {
  const res = await request(app).post('/api/notes').set(auth(who)).send({ title, content });
  return res.body.data;
}

// Upgrade helper so isolation tests aren't blocked by the Free 3-note limit.
async function upgrade(admin) {
  await request(app).post('/api/organisation/upgrade').set(auth(admin));
}

module.exports = { request, app, pool, createOrg, addMember, auth, createNote, upgrade };
