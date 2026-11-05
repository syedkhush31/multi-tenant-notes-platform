// Organisation routes: view my org (plan + usage) and upgrade to Pro (simulated).
const express = require('express');
const pool = require('../config/db');
const { authenticate, requireRole } = require('../middleware/auth');
const { sendSuccess } = require('../utils/response');

const router = express.Router();
router.use(authenticate);

// GET /api/organisation  -> any member can see plan and note usage
router.get('/', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const [orgs] = await pool.query(
      'SELECT id, name, plan FROM organisations WHERE id = ?',
      [tenantId]
    );
    const [counts] = await pool.query(
      'SELECT COUNT(*) AS total FROM notes WHERE tenant_id = ?',
      [tenantId]
    );
    return sendSuccess(res, {
      ...orgs[0],
      noteCount: counts[0].total,
      noteLimit: orgs[0].plan === 'free' ? 3 : null, // null = unlimited
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/organisation/upgrade  -> Admin only. No real payment: just flips the plan.
router.post('/upgrade', requireRole('admin'), async (req, res, next) => {
  try {
    await pool.query("UPDATE organisations SET plan = 'pro' WHERE id = ?", [req.user.tenantId]);
    return sendSuccess(res, { plan: 'pro' }, 'Upgraded to Pro (simulated)');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
