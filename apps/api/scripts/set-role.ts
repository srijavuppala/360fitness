/**
 * Gives an account a role, from the server itself:
 *
 *   npm run set-role -- doctor@clinic.example clinician
 *
 * Roles: patient (default), clinician (reads patients who shared with them),
 * admin (reads the audit log, no health data).
 */
import { openDb } from "../src/db.ts";
import { loadDataKey } from "../src/security/keys.ts";
import { protectDb } from "../src/security/protect.ts";
import { fieldCipher } from "../src/security/crypto.ts";
import { setRole } from "../src/security/roles.ts";
import type { Role } from "../src/security/auth.ts";

const [email, role] = process.argv.slice(2);
if (!email || !role) {
  console.error("Usage: npm run set-role -- <email> <patient|clinician|admin>");
  process.exit(1);
}
const databaseFile = process.env.DATABASE_FILE ?? "./data/360fitness.db";
const key = loadDataKey({
  databaseFile,
  envKey: process.env.DATA_ENCRYPTION_KEY,
  production: process.env.NODE_ENV === "production",
});
const db = openDb(databaseFile);
try {
  protectDb(db, fieldCipher(key));
  const result = setRole(db, key, email, role as Role);
  console.log(`Role changed from ${result.from} to ${result.to}.`);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  db.close();
}
