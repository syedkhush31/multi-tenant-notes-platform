// CLI: make an existing user a platform (super) admin.
//   node scripts/makePlatformAdmin.js someone@example.com
// This is the ONLY way (besides seed.sql) to set users.is_platform_admin.
// There is deliberately no API endpoint for it, so no web request can grant it.
require('../src/config/env');
const pool = require('../src/config/db');

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    console.error('Usage: node scripts/makePlatformAdmin.js <email>');
    process.exit(1);
  }
  const [result] = await pool.query(
    'UPDATE users SET is_platform_admin = TRUE WHERE email = ?',
    [email]
  );
  if (result.affectedRows === 0) {
    console.error(`No user found with email ${email}`);
    process.exit(1);
  }
  console.log(`${email} is now a platform admin.`);
}

main()
  .catch((err) => { console.error(err.message); process.exitCode = 1; })
  .finally(() => pool.end());
