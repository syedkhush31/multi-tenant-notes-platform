// Builds the Express app. Kept separate from server.js so tests can import it
// without opening a network port.
require('./config/env');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { makeLimiter } = require('./middleware/rateLimit');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();

// On Vercel every request arrives through one proxy; trust it so rate limits see the visitor's real IP.
if (process.env.VERCEL) app.set('trust proxy', 1);

app.use(helmet());                          // sets safe HTTP headers
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));  // parse JSON bodies

// Limit login/signup attempts to slow down password guessing (disabled in tests).
// Password-reset endpoints get a stricter limit so nobody can spam reset emails.
if (process.env.NODE_ENV !== 'test') {
  app.use('/api/auth/forgot-password', makeLimiter(5));
  app.use('/api/auth/reset-password', makeLimiter(10));
  app.use('/api/auth', makeLimiter(50));
}

app.use('/api/auth', require('./routes/auth'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/users', require('./routes/users'));
app.use('/api/organisation', require('./routes/organisation'));
app.use('/api/admin', require('./routes/admin')); // platform admin only

app.use(notFound);
app.use(errorHandler);

module.exports = app;
