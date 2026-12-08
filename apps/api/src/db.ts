import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type DB = DatabaseSync;

/**
 * Opens (or creates) the SQLite database and applies the schema.
 * Every table that holds a person's data has a user_id column and is
 * deleted with the account (ON DELETE CASCADE).
 */
export function openDb(file: string): DB {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  if (file !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
    // Only the account the server runs as may read the database file.
    chmodSync(file, 0o600);
  }
  migrate(db);
  return db;
}

/** Adds a column to a table that already exists, if it isn't there yet. */
function addColumn(db: DB, table: string, column: string, type: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as {
    name: string;
  }[];
  if (!cols.some((c) => c.name === column))
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}

function migrate(db: DB) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS auth_tokens_user ON auth_tokens(user_id);
    CREATE TABLE IF NOT EXISTS goals (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      kcal INTEGER NOT NULL,
      protein_g INTEGER NOT NULL,
      carbs_g INTEGER NOT NULL,
      fat_g INTEGER NOT NULL,
      workouts_per_week INTEGER NOT NULL,
      note TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      name TEXT NOT NULL,
      kcal INTEGER NOT NULL,
      protein_g REAL,
      carbs_g REAL,
      fat_g REAL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS meals_user_date ON meals(user_id, date);
    CREATE TABLE IF NOT EXISTS workouts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      goal TEXT NOT NULL,
      place TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      exercises_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS workouts_user ON workouts(user_id);
    CREATE TABLE IF NOT EXISTS workout_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      source TEXT NOT NULL,
      ref_id TEXT,
      status TEXT NOT NULL,
      done_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS workout_logs_user_date ON workout_logs(user_id, date);
  `);
  // Calorie intake: which common food a meal came from, and how many portions.
  addColumn(db, "meals", "food_id", "TEXT");
  addColumn(db, "meals", "servings", "REAL");
  // Goal-based intake: the plan (age, height, weight, pace...) behind the goal.
  addColumn(db, "goals", "plan_json", "TEXT");

  // ---- Health privacy safeguards -----------------------------------------
  // Emails are stored sealed; a keyed hash is what sign-in looks up.
  addColumn(db, "users", "email_hash", "TEXT");
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS users_email_hash ON users(email_hash)",
  );
  // Who may see what: patient (default), clinician (reads patients who
  // shared with them), admin (reads the audit log, no health data).
  addColumn(db, "users", "role", "TEXT NOT NULL DEFAULT 'patient'");
  // Wrong-password lockout.
  addColumn(db, "users", "failed_logins", "INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "users", "locked_until", "TEXT");
  // Auto sign-out after a quiet spell.
  addColumn(db, "auth_tokens", "last_seen_at", "TEXT");
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS care_team (
      patient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      clinician_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      granted_at TEXT NOT NULL,
      PRIMARY KEY (patient_id, clinician_id)
    );
    CREATE INDEX IF NOT EXISTS care_team_clinician ON care_team(clinician_id);
    -- Who did what to whose record, and when. Ids only: no health data.
    -- No foreign keys, so entries outlive a deleted account.
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      actor_id TEXT,
      subject_id TEXT,
      action TEXT NOT NULL,
      target TEXT,
      status INTEGER NOT NULL,
      ip TEXT
    );
    CREATE INDEX IF NOT EXISTS audit_log_subject ON audit_log(subject_id, at);
    CREATE INDEX IF NOT EXISTS audit_log_actor ON audit_log(actor_id, at);
    -- Health conditions a person chose to share, as one sealed JSON value.
    -- Only the owner reads it; it goes with the account.
    CREATE TABLE IF NOT EXISTS health_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      consent_given_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    -- Append-only: entries can be added, never changed or removed.
    CREATE TRIGGER IF NOT EXISTS audit_log_no_update BEFORE UPDATE ON audit_log
      BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
    CREATE TRIGGER IF NOT EXISTS audit_log_no_delete BEFORE DELETE ON audit_log
      BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
  `);
}
