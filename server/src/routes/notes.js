// Notes routes.
// SECURITY RULE (CLAUDE.md #3): every query below filters by tenant_id taken from
// req.user.tenantId (set by authenticate from the verified JWT/DB), NEVER from the
// request. A note from another tenant simply "doesn't exist" -> 404.
//
// PERMISSION RULE (author-based):
//   - Members can edit / pin / delete only notes THEY created.
//   - Admins can edit / pin / delete any note in THEIR OWN organisation.
// Order of checks matters: first "does the note exist in my tenant?" (404),
// only then "am I allowed to change it?" (403). So other tenants never learn
// that a note exists.
const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { requireString, parseId } = require('../utils/validate');

const router = express.Router();
router.use(authenticate); // all notes routes need a logged-in user

const FREE_PLAN_NOTE_LIMIT = 3;

// Columns returned for a note, plus the author's name (joined from users).
// The join also matches tenant_id, as a second safety net.
const NOTE_SELECT = `
  SELECT n.*, u.name AS author_name
  FROM notes n
  JOIN users u ON u.id = n.created_by AND u.tenant_id = n.tenant_id`;

// Fetch one note, only if it belongs to the caller's tenant.
async function findNote(id, tenantId) {
  const [rows] = await pool.query(
    `${NOTE_SELECT} WHERE n.id = ? AND n.tenant_id = ?`,
    [id, tenantId]
  );
  if (rows.length === 0) throw new HttpError(404, 'Note not found');
  return rows[0];
}

// Can this user change this note? Admin of the same org (the note was already
// loaded with a tenant filter) or the note's author.
function canModifyNote(user, note) {
  return user.role === 'admin' || note.created_by === user.id;
}

// Loads the note (404 if not in my tenant), then enforces author permission (403).
async function findNoteForChange(req, action) {
  const note = await findNote(parseId(req.params.id), req.user.tenantId);
  if (!canModifyNote(req.user, note)) {
    throw new HttpError(403, `You can only ${action} your own notes`);
  }
  return note;
}

// GET /api/notes?search=word   (pinned first, then newest)
router.get('/', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    let sql = `${NOTE_SELECT} WHERE n.tenant_id = ?`;
    const params = [tenantId];

    if (typeof req.query.search === 'string' && req.query.search.trim() !== '') {
      // Escape LIKE wildcards so "%" typed by a user is treated as plain text.
      const escaped = req.query.search.trim().replace(/[\\%_]/g, '\\$&');
      // The tenant_id condition stays AND-ed outside the OR group, so search
      // can never widen results beyond the caller's tenant.
      sql += ' AND (n.title LIKE ? OR n.content LIKE ?)';
      params.push(`%${escaped}%`, `%${escaped}%`);
    }
    sql += ' ORDER BY n.is_pinned DESC, n.updated_at DESC, n.id DESC';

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

// GET /api/notes/:id   (any member of the org can READ any note of the org)
router.get('/:id', async (req, res, next) => {
  try {
    const note = await findNote(parseId(req.params.id), req.user.tenantId);
    return sendSuccess(res, note);
  } catch (err) {
    next(err);
  }
});

// PUT /api/notes/:id   (author or org admin)
router.put('/:id', async (req, res, next) => {
  try {
    const note = await findNoteForChange(req, 'edit');
    const tenantId = req.user.tenantId;
    const title = requireString(req.body.title, 'Title', 200);
    const content = typeof req.body.content === 'string' ? req.body.content : '';

    // tenant_id stays in the WHERE as defence in depth.
    await pool.query(
      'UPDATE notes SET title = ?, content = ? WHERE id = ? AND tenant_id = ?',
      [title, content, note.id, tenantId]
    );
    return sendSuccess(res, await findNote(note.id, tenantId), 'Note updated');
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notes/:id/pin   -> toggles pinned state (author or org admin)
router.patch('/:id/pin', async (req, res, next) => {
  try {
    const note = await findNoteForChange(req, 'edit');
    const tenantId = req.user.tenantId;
    await pool.query(
      'UPDATE notes SET is_pinned = NOT is_pinned WHERE id = ? AND tenant_id = ?',
      [note.id, tenantId]
    );
    return sendSuccess(res, await findNote(note.id, tenantId), 'Note pin toggled');
  } catch (err) {
    next(err);
  }
});

// DELETE /api/notes/:id   (author or org admin)
router.delete('/:id', async (req, res, next) => {
  try {
    const note = await findNoteForChange(req, 'delete');
    await pool.query('DELETE FROM notes WHERE id = ? AND tenant_id = ?', [note.id, req.user.tenantId]);
    return sendSuccess(res, null, 'Note deleted');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
