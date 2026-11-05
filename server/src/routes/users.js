// User management (Admin only). Every query is scoped to the admin's own tenant.
const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { requireString, requireEmail, requirePassword, parseId } = require('../utils/validate');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

const ROLES = ['admin', 'member'];

// GET /api/users  -> everyone in my organisation
router.get('/', async (req, res, next) => {
  try {
    const [users] = await pool.query(
      'SELECT id, name, email, role, created_at FROM users WHERE tenant_id = ? ORDER BY id',
      [req.user.tenantId]
    );
    return sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
});

// POST /api/users  -> admin adds a user (with a temporary password) to MY organisation
router.post('/', async (req, res, next) => {
  try {
    const name = requireString(req.body.name, 'Name', 100);
    const email = requireEmail(req.body.email);
    const password = requirePassword(req.body.password);
    const role = req.body.role === undefined ? 'member' : req.body.role;
    if (!ROLES.includes(role)) throw new HttpError(400, 'Role must be admin or member');

    const hash = await bcrypt.hash(password, 10);
    // tenant_id comes from the admin's token, so they can only add to their own org.
    const [result] = await pool.query(
      // must_change_password = TRUE: the temporary password only works to set a real one.
      'INSERT INTO users (tenant_id, name, email, password_hash, role, must_change_password) VALUES (?, ?, ?, ?, ?, TRUE)',
      [req.user.tenantId, name, email, hash, role]
    );
    return sendSuccess(res, { id: result.insertId, name, email, role }, 'User added', 201);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return next(new HttpError(409, 'Email is already registered'));
    next(err);
  }
});

// PATCH /api/users/:id/role
router.patch('/:id/role', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const id = parseId(req.params.id);
    const role = req.body.role;
    if (!ROLES.includes(role)) throw new HttpError(400, 'Role must be admin or member');
    const tenantId = req.user.tenantId;

    await conn.beginTransaction();
    // Lock this tenant's admin rows so two simultaneous demotions can't remove the last admin.
    const [admins] = await conn.query(
      "SELECT id FROM users WHERE tenant_id = ? AND role = 'admin' FOR UPDATE",
      [tenantId]
    );
    // Target must be in MY tenant, otherwise it "doesn't exist" (404).
    const [targets] = await conn.query(
      'SELECT id, role FROM users WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );
    if (targets.length === 0) throw new HttpError(404, 'User not found');

    if (targets[0].role === 'admin' && role === 'member' && admins.length <= 1) {
      throw new HttpError(400, 'An organisation must keep at least one admin');
    }
    await conn.query('UPDATE users SET role = ? WHERE id = ? AND tenant_id = ?', [role, id, tenantId]);
    await conn.commit();

    return sendSuccess(res, { id, role }, 'Role updated');
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
