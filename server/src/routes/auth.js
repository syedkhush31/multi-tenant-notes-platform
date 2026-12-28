// Auth routes: signup (creates a new tenant), login, and "who am I".
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { requireString, requireEmail, requirePassword } = require('../utils/validate');
const mailer = require('../utils/mailer');

const router = express.Router();
const SALT_ROUNDS = 10; // bcrypt cost: higher = slower to brute force

// ----- Password reset helpers -----
const RESET_MINUTES = 30;
// ALWAYS the same answer, whether or not the email exists (no email enumeration).
const FORGOT_MESSAGE = 'If an account exists, a reset link has been sent';
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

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
    // true while the user still has an admin-chosen temporary password
    mustChangePassword: Boolean(user.must_change_password),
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
      'SELECT id, tenant_id, name, email, role, is_platform_admin, must_change_password FROM users WHERE id = ? AND tenant_id = ?',
      [req.user.id, req.user.tenantId]
    );
    return sendSuccess(res, publicUser(rows[0]));
  } catch (err) {
    next(err);
  }
});


// POST /api/auth/change-password   body: { currentPassword, newPassword }
// Any logged-in user (also the only thing a "must change password" user can do).
router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const current = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = requirePassword(req.body.newPassword); // min 8 chars

    const [rows] = await pool.query(
      'SELECT email, password_hash FROM users WHERE id = ? AND tenant_id = ?',
      [req.user.id, req.user.tenantId]
    );
    // The public demo login must keep working for the next visitor.
    if (rows[0].email === process.env.VITE_DEMO_EMAIL) {
      throw new HttpError(403, 'The password of the demo account cannot be changed');
    }
    if (!(await bcrypt.compare(current, rows[0].password_hash))) {
      throw new HttpError(400, 'Current password is incorrect');
    }
    if (newPassword === current) {
      throw new HttpError(400, 'New password must be different from the current one');
    }

    const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await pool.query(
      'UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ? AND tenant_id = ?',
      [hash, req.user.id, req.user.tenantId]
    );
    return sendSuccess(res, null, 'Password changed');
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password   body: { email }
// Always answers 200 with the same message. Only the (hidden) side effects differ.
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const [rows] = await pool.query(
      `SELECT u.id, u.email, o.status AS org_status
         FROM users u JOIN organisations o ON o.id = u.tenant_id
         WHERE u.email = ?`,
      [email]
    );
    const user = rows[0];

    // Suspended organisations can't reset passwords (and we don't say so).
    if (user && user.org_status === 'active') {
      // The random token is what we email. We store ONLY its hash.
      const token = crypto.randomBytes(32).toString('hex');
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        // A new link invalidates any older, still-unused links of this user.
        await conn.query(
          'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
          [user.id]
        );
        await conn.query(
          `INSERT INTO password_resets (user_id, token_hash, expires_at)
           VALUES (?, ?, NOW() + INTERVAL '${RESET_MINUTES} minutes')`,
          [user.id, sha256(token)]
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
      try {
        await mailer.sendMail({
          to: user.email,
          subject: 'Reset your password',
          text: `Use this link to choose a new password (valid for ${RESET_MINUTES} minutes):

${link}

If you didn't ask for this, ignore this email.`,
        });
      } catch (err) {
        // Never let a mail failure change the response (that would reveal the account exists).
        console.error('Could not send reset email:', err.message);
      }
    }
    return sendSuccess(res, null, FORGOT_MESSAGE);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password   body: { token, password }
router.post('/reset-password', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const password = requirePassword(req.body.password);
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    const INVALID = 'This reset link is invalid or has expired';

    await conn.beginTransaction();
    // FOR UPDATE locks the row, so two simultaneous requests can't both use one link.
    const [rows] = await conn.query(
      `SELECT pr.id, pr.user_id, o.status AS org_status
         FROM password_resets pr
         JOIN users u ON u.id = pr.user_id
         JOIN organisations o ON o.id = u.tenant_id
         WHERE pr.token_hash = ? AND pr.used_at IS NULL AND pr.expires_at > NOW()
         FOR UPDATE`,
      [sha256(token)]
    );
    // Same message for wrong, expired and already-used links.
    if (rows.length === 0) throw new HttpError(400, INVALID);
    if (rows[0].org_status === 'suspended') throw new HttpError(403, 'Organisation suspended');

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    await conn.query(
      'UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?',
      [hash, rows[0].user_id]
    );
    // Single use: burn this link and any other open links of the user.
    await conn.query(
      'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
      [rows[0].user_id]
    );
    await conn.commit();
    return sendSuccess(res, null, 'Password updated. You can now log in.');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
