// Runs once before all tests: (re)creates the empty test database from schema.sql.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

module.exports = async () => {
  require('../src/config/env');
  const connect = async (database) => {
    const client = new Client({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      database,
    });
    await client.connect();
    return client;
  };
  const server = await connect('postgres');
  await server.query('DROP DATABASE IF EXISTS notes_platform_test');
  await server.query('CREATE DATABASE notes_platform_test');
  await server.end();

  const testDb = await connect('notes_platform_test');
  await testDb.query(fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8'));
  await testDb.end();
};
