// Auth routes: signup (creates a new tenant), login, and "who am I".
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { requireString, requireEmail, requirePassword } = require('../utils/validate');

const router = express.Router();
const SALT_ROUNDS = 10; // bcrypt cost: higher = slower to brute force

// Creates a signed token. It holds ids only, never the password.
function makeToken(user) {
  return jwt.sign(
    { userId: user.id, tenantId: user.tenant_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

// Safe user object to return to the client (no password_hash).
function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tenantId: user.tenant_id,
    // Read-only: the UI uses it to show the Admin page link. It can only be
    // changed in the database (seed.sql or scripts/makePlatformAdmin.js).
    isPlatformAdmin: Boolean(user.is_platform_admin),
  };
}

// POST /api/auth/signup  -> creates organisation + its first Admin user
router.post('/signup', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const orgName = requireString(req.body.organisationName, 'Organisation name', 100);
    const name = requireString(req.body.name, 'Name', 100);
    const email = requireEmail(req.body.email);
    const password = requirePassword(req.body.password);

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Transaction: either BOTH the organisation and the user are created, or neither.
    await conn.beginTransaction();
    const [existing] = await conn.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) throw new HttpError(409, 'Email is already registered');

    const [orgResult] = await conn.query('INSERT INTO organisations (name) VALUES (?)', [orgName]);
    const tenantId = orgResult.insertId;
    const [userResult] = await conn.query(
      'INSERT INTO users (tenant_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [tenantId, name, email, passwordHash, 'admin']
    );
    await conn.commit();

    const user = { id: userResult.insertId, tenant_id: tenantId, name, email, role: 'admin' };
    return sendSuccess(res, { token: makeToken(user), user: publicUser(user) }, 'Account created', 201);
  } catch (err) {
    await conn.rollback();
    // Two simultaneous signups with the same email: the UNIQUE index rejects the second.
    if (err.code === 'ER_DUP_ENTRY') return next(new HttpError(409, 'Email is already registered'));
    next(err);
  } finally {
    conn.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = requireEmail(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    const [rows] = await pool.query(
      `SELECT u.*, o.status AS org_status
         FROM users u JOIN organisations o ON o.id = u.tenant_id
         WHERE u.email = ?`,
      [email]
    );
    const user = rows[0];
    // Same message for "no such email" and "wrong password" so attackers can't
    // discover which emails are registered.
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw new HttpError(401, 'Invalid email or password');
    // Only after the password is correct do we reveal that the org is suspended.
    if (user.org_status === 'suspended') throw new HttpError(403, 'Organisation suspended');

    return sendSuccess(res, { token: makeToken(user), user: publicUser(user) }, 'Logged in');
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, tenant_id, name, email, role, is_platform_admin FROM users WHERE id = ? AND tenant_id = ?',
      [req.user.id, req.user.tenantId]
    );
    return sendSuccess(res, publicUser(rows[0]));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
