// Platform admin routes (/api/admin). Only for the product owner(s).
//
// PRIVACY RULE: these routes only ever return AGGREGATES (counts) and
// organisation metadata. No query here selects notes.title or notes.content,
// so a platform admin cannot read customers' notes through this API.
//
// Every state-changing action is written to audit_log in the same transaction.
const express = require('express');
const pool = require('../config/db');
const { authenticate, requirePlatformAdmin } = require('../middleware/auth');
const { sendSuccess, HttpError } = require('../utils/response');
const { parseId } = require('../utils/validate');

const router = express.Router();
router.use(authenticate, requirePlatformAdmin);

// Loads an organisation by id, or 404.
async function getOrg(conn, id) {
  const [rows] = await conn.query('SELECT id, name, plan, status FROM organisations WHERE id = ? FOR UPDATE', [id]);
  if (rows.length === 0) throw new HttpError(404, 'Organisation not found');
  return rows[0];
}

// Runs fn(conn, org) in a transaction and records one audit_log row.
async function changeOrganisation(req, action, buildChange) {
  const id = parseId(req.params.id);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const org = await getOrg(conn, id);
    const details = await buildChange(conn, org); // applies the change, returns audit text
    await conn.query(
      'INSERT INTO audit_log (admin_user_id, action, organisation_id, details) VALUES (?, ?, ?, ?)',
      [req.user.id, action, org.id, `${org.name}: ${details}`.slice(0, 255)]
    );
    await conn.commit();
    const [rows] = await pool.query('SELECT id, name, plan, status FROM organisations WHERE id = ?', [id]);
    return rows[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// GET /api/admin/stats
router.get('/stats', async (req, res, next) => {
  try {
    const [[orgs]] = await pool.query(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE plan = 'free') AS free,
              COUNT(*) FILTER (WHERE plan = 'pro') AS pro,
              COUNT(*) FILTER (WHERE status = 'suspended') AS suspended
         FROM organisations`
    );
    const [[users]] = await pool.query('SELECT COUNT(*) AS total FROM users');
    const [[notes]] = await pool.query('SELECT COUNT(*) AS total FROM notes');
    return sendSuccess(res, {
      organisations: Number(orgs.total),
      users: users.total,
      notes: notes.total,
      freeOrganisations: Number(orgs.free),
      proOrganisations: Number(orgs.pro),
      suspendedOrganisations: Number(orgs.suspended),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/organisations   (counts only, never note content)
router.get('/organisations', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.id, o.name, o.plan, o.status, o.created_at,
              (SELECT COUNT(*) FROM users u WHERE u.tenant_id = o.id) AS user_count,
              (SELECT COUNT(*) FROM notes n WHERE n.tenant_id = o.id) AS note_count
         FROM organisations o
         ORDER BY o.created_at DESC, o.id DESC`
    );
    return sendSuccess(res, rows);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/organisations/:id/plan   body: { plan: 'free' | 'pro' }
router.patch('/organisations/:id/plan', async (req, res, next) => {
  try {
    const plan = req.body.plan;
    if (plan !== 'free' && plan !== 'pro') throw new HttpError(400, "Plan must be 'free' or 'pro'");
    const org = await changeOrganisation(req, 'change_plan', async (conn, current) => {
      await conn.query('UPDATE organisations SET plan = ? WHERE id = ?', [plan, current.id]);
      return `plan ${current.plan} -> ${plan}`;
    });
    return sendSuccess(res, org, 'Plan updated');
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/organisations/:id/suspend   body: { suspended: true | false }
router.patch('/organisations/:id/suspend', async (req, res, next) => {
  try {
    const suspended = req.body.suspended;
    if (typeof suspended !== 'boolean') throw new HttpError(400, 'suspended must be true or false');
    const org = await changeOrganisation(req, suspended ? 'suspend' : 'unsuspend', async (conn, current) => {
      // Never lock out the platform's own organisation (that would lock out the admins).
      if (suspended && current.id === req.user.tenantId) {
        throw new HttpError(400, 'You cannot suspend your own organisation');
      }
      await conn.query('UPDATE organisations SET status = ? WHERE id = ?', [suspended ? 'suspended' : 'active', current.id]);
      return suspended ? 'suspended' : 'unsuspended';
    });
    return sendSuccess(res, org, suspended ? 'Organisation suspended' : 'Organisation unsuspended');
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/audit-log   (latest 100 actions)
router.get('/audit-log', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.action, a.details, a.created_at, a.organisation_id,
              u.email AS admin_email, o.name AS organisation_name
         FROM audit_log a
         JOIN users u ON u.id = a.admin_user_id
         LEFT JOIN organisations o ON o.id = a.organisation_id
         ORDER BY a.id DESC
         LIMIT 100`
    );
    return sendSuccess(res, rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
