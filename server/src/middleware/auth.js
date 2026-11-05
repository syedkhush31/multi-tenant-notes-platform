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
    // JOIN organisations to also learn whether the tenant is suspended.
    const [rows] = await pool.query(
      `SELECT u.id, u.tenant_id, u.role, u.is_platform_admin, u.must_change_password, o.status AS org_status
         FROM users u JOIN organisations o ON o.id = u.tenant_id
         WHERE u.id = ?`,
      [payload.userId]
    );
    const user = rows[0];
    // Also reject if the token's tenant no longer matches the user's tenant.
    if (!user || user.tenant_id !== payload.tenantId) {
      return sendError(res, 401, 'Invalid or expired token');
    }

    // A platform admin suspended this whole organisation: block every request.
    if (user.org_status === 'suspended') {
      return sendError(res, 403, 'Organisation suspended');
    }

    // A user created by an admin (temporary password) must choose their own password
    // first. Until then ONLY "who am I" and "change password" work; everything else is 403.
    const path = req.originalUrl.split('?')[0];
    const allowedWhileForced = path === '/api/auth/me' || path === '/api/auth/change-password';
    if (user.must_change_password && !allowedWhileForced) {
      return sendError(res, 403, 'You must change your password before continuing', {
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    // isPlatformAdmin comes from the DATABASE row, never from the JWT, so a
    // forged or old token can't claim it.
    req.user = {
      id: user.id,
      tenantId: user.tenant_id,
      role: user.role,
      isPlatformAdmin: user.is_platform_admin === 1,
    };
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

// requirePlatformAdmin: only the product owner(s). Org admins do NOT qualify.
function requirePlatformAdmin(req, res, next) {
  if (!req.user.isPlatformAdmin) {
    return sendError(res, 403, 'Platform admin access required');
  }
  next();
}

module.exports = { authenticate, requireRole, requirePlatformAdmin };
