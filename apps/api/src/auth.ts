import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { DB } from "./db.ts";

const SESSION_DAYS = 30;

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

/** Creates an opaque session token. Only its SHA-256 hash is stored. */
export function createSession(db: DB, userId: string): string {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  db.prepare(
    "INSERT INTO auth_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
  ).run(sha256(token), userId, now.toISOString(), expires.toISOString());
  db.prepare("DELETE FROM auth_tokens WHERE expires_at < ?").run(
    now.toISOString(),
  );
  return token;
}

export function deleteSession(db: DB, token: string) {
  db.prepare("DELETE FROM auth_tokens WHERE token_hash = ?").run(sha256(token));
}

function bearer(req: Request): string | undefined {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      token?: string;
    }
  }
}

/** Rejects requests without a valid, unexpired session token. */
export function requireAuth(db: DB) {
  const find = db.prepare(
    "SELECT user_id, expires_at FROM auth_tokens WHERE token_hash = ?",
  );
  return (req: Request, res: Response, next: NextFunction) => {
    const token = bearer(req);
    const row = token
      ? (find.get(sha256(token)) as
          { user_id: string; expires_at: string } | undefined)
      : undefined;
    if (!token || !row || row.expires_at < new Date().toISOString()) {
      res.status(401).json({ error: "Please sign in again." });
      return;
    }
    req.userId = row.user_id;
    req.token = token;
    next();
  };
}
