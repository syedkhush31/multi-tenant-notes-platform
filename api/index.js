// Vercel entry point: runs the Express app from server/ as one function (routes are in vercel.json).
// The Neon database connected to the Vercel project provides the PG* variables.
const { env } = process;
env.DB_HOST ||= env.PGHOST;
env.DB_USER ||= env.PGUSER;
env.DB_PASSWORD ||= env.PGPASSWORD;
env.DB_NAME ||= env.PGDATABASE;
env.DB_SSL ||= "true";
env.CLIENT_URL ||= `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;

module.exports = require("../server/src/app");
