// Runs once before all tests: (re)creates the empty test database from schema.sql.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

module.exports = async () => {
  require('../src/config/env');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });
  // Reuse the real schema, but swap the database name for the test one.
  const schema = fs
    .readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8')
    .replace(/notes_platform/g, 'notes_platform_test');
  await conn.query('DROP DATABASE IF EXISTS notes_platform_test');
  await conn.query(schema);
  await conn.end();
};
