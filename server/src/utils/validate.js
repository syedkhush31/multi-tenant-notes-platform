// Tiny validation helpers. They throw HttpError(400) so routes stay short.
const { HttpError } = require('./response');

function requireString(value, field, max) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(400, `${field} is required`);
  }
  if (value.trim().length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters`);
  }
  return value.trim();
}

function requireEmail(value) {
  const email = requireString(value, 'Email', 255).toLowerCase();
  // Deliberately simple check: something@something.something
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Email is not valid');
  }
  return email;
}

function requirePassword(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters');
  }
  // bcrypt only uses the first 72 bytes, so cap the length.
  if (value.length > 72) throw new HttpError(400, 'Password is too long');
  return value;
}

// Parses a route id like "12"; anything else gives 404 (same as "not found").
function parseId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(404, 'Not found');
  return id;
}

module.exports = { requireString, requireEmail, requirePassword, parseId };
