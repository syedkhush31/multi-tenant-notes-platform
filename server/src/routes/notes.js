// Notes routes.
// SECURITY RULE (CLAUDE.md #3): every query below filters by tenant_id taken from
// req.user.tenantId (set by authenticate from the verified JWT/DB), NEVER from the
// request. A note from another tenant simply "doesn't exist" -> 404.
const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { requireString, parseId } = require('../utils/validate');

const router = express.Router();
router.use(authenticate); // all notes routes need a logged-in user

const FREE_PLAN_NOTE_LIMIT = 3;

// Fetch one note, only if it belongs to the caller's tenant.
async function findNote(id, tenantId) {
  const [rows] = await pool.query(
    'SELECT * FROM notes WHERE id = ? AND tenant_id = ?',
    [id, tenantId]
  );
  if (rows.length === 0) throw new HttpError(404, 'Note not found');
  return rows[0];
}

// GET /api/notes?search=word   (pinned first, then newest)
router.get('/', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    let sql = 'SELECT * FROM notes WHERE tenant_id = ?';
    const params = [tenantId];

    if (typeof req.query.search === 'string' && req.query.search.trim() !== '') {
      // Escape LIKE wildcards so "%" typed by a user is treated as plain text.
      const escaped = req.query.search.trim().replace(/[\\%_]/g, '\\$&');
      // The tenant_id condition stays AND-ed outside the OR group, so search
      // can never widen results beyond the caller's tenant.
      sql += ' AND (title LIKE ? OR content LIKE ?)';
      params.push(`%${escaped}%`, `%${escaped}%`);
    }
    sql += ' ORDER BY is_pinned DESC, updated_at DESC, id DESC';

    const [notes] = await pool.query(sql, params);
    return sendSuccess(res, notes);
  } catch (err) {
    next(err);
  }
});

// POST /api/notes   (Free plan: max 3 notes per organisation)
router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    // Only title/content are read from the body. A tenant_id sent by the client is ignored.
    const title = requireString(req.body.title, 'Title', 200);
    const content = typeof req.body.content === 'string' ? req.body.content : '';
    const tenantId = req.user.tenantId;

    // Transaction + row lock on the organisation: two simultaneous requests can't
    // both pass the limit check and exceed 3 notes.
    await conn.beginTransaction();
    const [orgs] = await conn.query(
      'SELECT plan FROM organisations WHERE id = ? FOR UPDATE',
      [tenantId]
    );
    if (orgs[0].plan === 'free') {
      const [counts] = await conn.query(
        'SELECT COUNT(*) AS total FROM notes WHERE tenant_id = ?',
        [tenantId]
      );
      if (counts[0].total >= FREE_PLAN_NOTE_LIMIT) {
        throw new HttpError(403, 'Free plan is limited to 3 notes. Upgrade to Pro for unlimited notes.');
      }
    }
    const [result] = await conn.query(
      'INSERT INTO notes (tenant_id, created_by, title, content) VALUES (?, ?, ?, ?)',
      [tenantId, req.user.id, title, content]
    );
    await conn.commit();

    const note = await findNote(result.insertId, tenantId);
    return sendSuccess(res, note, 'Note created', 201);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// GET /api/notes/:id
router.get('/:id', async (req, res, next) => {
  try {
    const note = await findNote(parseId(req.params.id), req.user.tenantId);
    return sendSuccess(res, note);
  } catch (err) {
    next(err);
  }
});

// PUT /api/notes/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const tenantId = req.user.tenantId;
    const title = requireString(req.body.title, 'Title', 200);
    const content = typeof req.body.content === 'string' ? req.body.content : '';

    // tenant_id in the WHERE means a foreign note matches 0 rows.
    const [result] = await pool.query(
      'UPDATE notes SET title = ?, content = ? WHERE id = ? AND tenant_id = ?',
      [title, content, id, tenantId]
    );
    if (result.affectedRows === 0) throw new HttpError(404, 'Note not found');

    return sendSuccess(res, await findNote(id, tenantId), 'Note updated');
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notes/:id/pin   -> toggles pinned state
router.patch('/:id/pin', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const tenantId = req.user.tenantId;
    const [result] = await pool.query(
      'UPDATE notes SET is_pinned = NOT is_pinned WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );
    if (result.affectedRows === 0) throw new HttpError(404, 'Note not found');

    return sendSuccess(res, await findNote(id, tenantId), 'Note pin toggled');
  } catch (err) {
    next(err);
  }
});

// DELETE /api/notes/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM notes WHERE id = ? AND tenant_id = ?',
      [parseId(req.params.id), req.user.tenantId]
    );
    if (result.affectedRows === 0) throw new HttpError(404, 'Note not found');
    return sendSuccess(res, null, 'Note deleted');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
