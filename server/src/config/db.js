// MySQL connection pool (mysql2, promise API). No ORM: we write plain SQL.
// A pool reuses connections instead of opening a new one per request.
require('./env');
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  // Tests set DB_NAME to a separate database so they never touch real data.
  database: process.env.DB_NAME || 'notes_platform',
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = pool;
