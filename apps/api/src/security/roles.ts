import type { Role } from "./auth.ts";
import { fieldCipher } from "./crypto.ts";
import type { DB } from "../db.ts";

export const ROLES: Role[] = ["patient", "clinician", "admin"];

/**
 * Gives an account a role. There is no API for this on purpose: only someone
 * with the server and its key can do it (see scripts/set-role.ts).
 * Ends that account's sign-ins so the new role applies from the next one.
 */
export function setRole(db: DB, dataKey: Buffer, email: string, role: Role) {
  if (!ROLES.includes(role))
    throw new Error(`Role must be one of: ${ROLES.join(", ")}.`);
  const cipher = fieldCipher(dataKey);
  const row = db
    .prepare("SELECT id, role FROM users WHERE email_hash = ?")
    .get(cipher.emailIndex(email)) as { id: string; role: Role } | undefined;
  if (!row) throw new Error("No account uses that email.");
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, row.id);
  db.prepare("DELETE FROM auth_tokens WHERE user_id = ?").run(row.id);
  db.prepare(
    "INSERT INTO audit_log (at, actor_id, subject_id, action, target, status, ip) VALUES (?, NULL, ?, ?, NULL, 200, NULL)",
  ).run(
    new Date().toISOString(),
    row.id,
    `role set to ${role} (server script)`,
  );
  return { id: row.id, from: row.role, to: role };
}
