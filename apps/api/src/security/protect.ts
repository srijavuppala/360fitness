import type { FieldCipher } from "./crypto.ts";
import { isSealed } from "./crypto.ts";
import type { DB } from "../db.ts";

const KEY_CHECK = "360 Fitness key check";

/**
 * Makes sure the database and the key belong together, then seals any
 * personal or health text still stored in the clear (rows written before
 * encryption was added). Safe to run on every start.
 */
export function protectDb(db: DB, cipher: FieldCipher) {
  const saved = db
    .prepare("SELECT value FROM meta WHERE key = 'key_check'")
    .get() as { value: string } | undefined;
  if (saved) {
    let ok = false;
    try {
      ok = cipher.open(saved.value) === KEY_CHECK;
    } catch {
      ok = false;
    }
    if (!ok)
      throw new Error(
        "DATA_ENCRYPTION_KEY does not match this database. Use the key it was created with.",
      );
  } else {
    db.prepare("INSERT INTO meta (key, value) VALUES ('key_check', ?)").run(
      cipher.seal(KEY_CHECK),
    );
  }

  const seal = (value: unknown) =>
    value === null || value === undefined || isSealed(value)
      ? value
      : cipher.seal(String(value));

  db.exec("BEGIN");
  try {
    const users = db
      .prepare("SELECT id, email, name, email_hash FROM users")
      .all() as Record<string, unknown>[];
    const updateUser = db.prepare(
      "UPDATE users SET email = ?, name = ?, email_hash = ? WHERE id = ?",
    );
    for (const u of users) {
      if (isSealed(u.email) && isSealed(u.name) && u.email_hash) continue;
      const plainEmail = cipher.open(u.email);
      updateUser.run(
        seal(u.email) as string,
        seal(u.name) as string,
        cipher.emailIndex(plainEmail),
        String(u.id),
      );
    }
    sealColumns(db, "meals", "id", ["name"], seal);
    sealColumns(db, "goals", "user_id", ["note", "plan_json"], seal);
    sealColumns(db, "workouts", "id", ["name", "exercises_json"], seal);
    sealColumns(db, "workout_logs", "id", ["title"], seal);
    sealColumns(db, "health_profiles", "user_id", ["data"], seal);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function sealColumns(
  db: DB,
  table: string,
  idColumn: string,
  columns: string[],
  seal: (value: unknown) => unknown,
) {
  const rows = db
    .prepare(`SELECT ${idColumn} AS rid, ${columns.join(", ")} FROM ${table}`)
    .all() as Record<string, unknown>[];
  const update = db.prepare(
    `UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(", ")} WHERE ${idColumn} = ?`,
  );
  for (const row of rows) {
    if (columns.every((c) => row[c] === null || isSealed(row[c]))) continue;
    update.run(
      ...(columns.map((c) => seal(row[c])) as (string | null)[]),
      String(row.rid),
    );
  }
}
