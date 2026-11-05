// Rate limiters. When the limit is hit we answer with our normal
// { success, message, data } JSON (status 429) so the UI can show the message.
const rateLimit = require('express-rate-limit');

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const TOO_MANY = 'Too many attempts. Try again in 15 minutes.';

function makeLimiter(max) {
  return rateLimit({
    windowMs: WINDOW_MS,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ success: false, message: TOO_MANY, data: null }),
  });
}

module.exports = { makeLimiter, TOO_MANY };
