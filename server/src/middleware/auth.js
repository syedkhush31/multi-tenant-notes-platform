// authenticate: proves who the caller is and which tenant they belong to.
// After this runs, req.user = { id, tenantId, role }.
// tenantId comes from the DATABASE row of the user identified by the signed JWT,
// never from the request body/query/params, so a client cannot choose its tenant.
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { sendError } = require('../utils/response');

async function authenticate(req, res, next) {
  try {
    // Expect header:  Authorization: Bearer <token>
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return sendError(res, 401, 'Authentication required');
    }

    // Throws if the signature is wrong or the token expired.
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return sendError(res, 401, 'Invalid or expired token');
    }

    // Re-load the user so deleted users / changed roles take effect immediately.
    const [rows] = await pool.query(
      'SELECT id, tenant_id, role FROM users WHERE id = ?',
      [payload.userId]
    );
    const user = rows[0];
    // Also reject if the token's tenant no longer matches the user's tenant.
    if (!user || user.tenant_id !== payload.tenantId) {
      return sendError(res, 401, 'Invalid or expired token');
    }

    req.user = { id: user.id, tenantId: user.tenant_id, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}

// requireRole('admin'): blocks users whose role is not allowed (403).
function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return sendError(res, 403, 'You do not have permission to do this');
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
