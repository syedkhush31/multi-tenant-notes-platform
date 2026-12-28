// PostgreSQL connection pool (promise API). No ORM: we write plain SQL.
// A pool reuses connections instead of opening a new one per request.
require('./env');
const { createPool } = require('./postgres');

const pool = createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  // Tests set DB_NAME to a separate database so they never touch real data.
  database: process.env.DB_NAME || 'notes_platform',
  ssl: process.env.DB_SSL === 'true', // hosted databases (Neon) need an encrypted connection
  max: 10,
});

module.exports = pool;
