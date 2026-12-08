import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { DB } from "../db.ts";

/** scrypt with a random salt; stored as "scrypt$salt$hash" (base64). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt64, hash64] = stored.split("$");
  if (scheme !== "scrypt" || !salt64 || !hash64) return false;
  const expected = Buffer.from(hash64, "base64");
  const actual = scryptSync(password, Buffer.from(salt64, "base64"), 64);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

/**
 * How long a sign-in lasts. A sign-in ends after `idleMinutes` without any
 * request (auto sign-out), and in any case `maxHours` after it started.
 */
export type SessionRules = {
  idleMinutes: number;
  maxHours: number;
  /** Clock in milliseconds; tests move it forward. */
  now: () => number;
};

export const DEFAULT_SESSION_RULES: SessionRules = {
  idleMinutes: 15,
  maxHours: 12,
  now: () => Date.now(),
};

/** Only record activity this often, so every request isn't a write. */
const TOUCH_EVERY_MS = 30_000;

export const IDLE_MESSAGE = (minutes: number) =>
  `You were signed out after ${minutes} minutes without activity. Please sign in again.`;

const iso = (ms: number) => new Date(ms).toISOString();

/** Creates an opaque session token. Only its SHA-256 hash is stored. */
export function createSession(
  db: DB,
  userId: string,
  rules: SessionRules = DEFAULT_SESSION_RULES,
): string {
  const token = randomBytes(32).toString("base64url");
  const now = rules.now();
  db.prepare(
    "INSERT INTO auth_tokens (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)",
  ).run(
    sha256(token),
    userId,
    iso(now),
    iso(now + rules.maxHours * 3_600_000),
    iso(now),
  );
  db.prepare(
    "DELETE FROM auth_tokens WHERE expires_at < ? OR last_seen_at < ?",
  ).run(iso(now), iso(now - rules.idleMinutes * 60_000));
  return token;
}

export function deleteSession(db: DB, token: string) {
  db.prepare("DELETE FROM auth_tokens WHERE token_hash = ?").run(sha256(token));
}

/** Ends every sign-in of one account, such as after a password change. */
export function deleteAllSessions(db: DB, userId: string) {
  db.prepare("DELETE FROM auth_tokens WHERE user_id = ?").run(userId);
}

function bearer(req: Request): string | undefined {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1];
}

export type Role = "patient" | "clinician" | "admin";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      role?: Role;
      token?: string;
    }
  }
}

type TokenRow = {
  user_id: string;
  role: Role;
  created_at: string;
  expires_at: string;
  last_seen_at: string | null;
};

/**
 * Rejects requests without a live session token: unknown, past its end, or
 * quiet for longer than the idle limit (that one is ended for good).
 */
export function requireAuth(
  db: DB,
  rules: SessionRules = DEFAULT_SESSION_RULES,
  /** Told when a sign-in is ended here, for the audit log. */
  onEnded?: (userId: string, reason: "idle" | "expired", ip?: string) => void,
) {
  const find = db.prepare(
    `SELECT t.user_id, t.created_at, t.expires_at, t.last_seen_at, u.role
     FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?`,
  );
  const touch = db.prepare(
    "UPDATE auth_tokens SET last_seen_at = ? WHERE token_hash = ?",
  );
  const remove = db.prepare("DELETE FROM auth_tokens WHERE token_hash = ?");
  return (req: Request, res: Response, next: NextFunction) => {
    const token = bearer(req);
    const hash = token ? sha256(token) : "";
    const row = token ? (find.get(hash) as TokenRow | undefined) : undefined;
    const now = rules.now();
    if (!token || !row || row.expires_at < iso(now)) {
      if (row) {
        remove.run(hash);
        onEnded?.(row.user_id, "expired", req.ip);
      }
      res.status(401).json({ error: "Please sign in again." });
      return;
    }
    const lastSeen = Date.parse(row.last_seen_at ?? row.created_at);
    if (now - lastSeen > rules.idleMinutes * 60_000) {
      remove.run(hash);
      onEnded?.(row.user_id, "idle", req.ip);
      res
        .status(401)
        .json({ error: IDLE_MESSAGE(rules.idleMinutes), reason: "idle" });
      return;
    }
    if (now - lastSeen >= TOUCH_EVERY_MS) touch.run(iso(now), hash);
    req.userId = row.user_id;
    req.role = row.role;
    req.token = token;
    next();
  };
}

/** Lets only the given roles through. Use after requireAuth. */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.role || !roles.includes(req.role)) {
      res.status(403).json({ error: "Your account can't open this." });
      return;
    }
    next();
  };
}
