import type { DB } from "../db.ts";

export type AuditEntry = {
  /** Who did it (null when nobody was signed in, such as a failed sign-in). */
  actorId: string | null;
  /** Whose record it was about. */
  subjectId: string | null;
  /** What happened, such as "GET /meals" or "sign-in". Never health data. */
  action: string;
  /** The id of the item it touched, if any. */
  target?: string | null;
  /** HTTP-style result: 200s went through, 400s were refused. */
  status: number;
  ip?: string | null;
};

/**
 * Append-only record of who read or changed whose data. The table refuses
 * updates and deletes, and keeps entries after an account is deleted.
 */
export function auditLog(db: DB, now: () => number) {
  const insert = db.prepare(
    "INSERT INTO audit_log (at, actor_id, subject_id, action, target, status, ip) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  return (entry: AuditEntry) => {
    insert.run(
      new Date(now()).toISOString(),
      entry.actorId,
      entry.subjectId,
      entry.action,
      entry.target ?? null,
      entry.status,
      entry.ip ?? null,
    );
  };
}
