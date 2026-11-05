// Runs before each test file. Points the app at a SEPARATE test database so
// tests can never touch real data.
require('../src/config/env');
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'notes_platform_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
