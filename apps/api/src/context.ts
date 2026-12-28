import { randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import type { DB } from "./db.ts";
import { mappers, type Row } from "./mappers.ts";
import { auditLog } from "./security/audit.ts";
import {
  DEFAULT_SESSION_RULES,
  requireAuth,
  requireRole,
  type SessionRules,
} from "./security/auth.ts";
import { fieldCipher } from "./security/crypto.ts";
import { protectDb } from "./security/protect.ts";

export type AppOptions = {
  /** Allowed browser origins; empty allows any (tokens are not cookies). */
  corsOrigins?: string[];
  /** Max sign-in/sign-up attempts per IP per 15 minutes. */
  authLimit?: number;
  /**
   * 32-byte key that seals personal and health text in the database.
   * Required for a real server; tests may leave it out (a throwaway key).
   */
  dataKey?: Buffer;
  /** Auto sign-out and sign-in length; see SessionRules. */
  session?: Partial<SessionRules>;
  /** Wrong passwords in a row before an account locks, and for how long. */
  lockout?: { attempts: number; minutes: number };
  /** Refuse requests that didn't arrive over HTTPS (except /health). */
  requireHttps?: boolean;
  /** Express "trust proxy": which proxies may report the client's address and https. */
  trustProxy?: boolean | number | string;
};

export type Handler = (req: Request, res: Response, next: NextFunction) => void;

/** Runs middleware one after another, as one. */
export const chain =
  (...steps: Handler[]): Handler =>
  (req, res, next) => {
    const run = (i: number) => (err?: unknown) => {
      if (err) return next(err);
      if (i === steps.length) return next();
      steps[i](req, res, run(i + 1));
    };
    run(0)();
  };

/** The signed-in account's id. Only call it behind `ctx.auth`. */
export const uid = (req: Request) => req.userId as string;

/**
 * Everything a route needs, built once per app: the database, the cipher
 * that seals health text, the audit log and the sign-in guards. Routes get
 * this instead of reaching for globals, so tests can build a fresh app.
 */
export function buildContext(db: DB, options: AppOptions = {}) {
  const rules: SessionRules = { ...DEFAULT_SESSION_RULES, ...options.session };
  const clock = rules.now;
  const cipher = fieldCipher(options.dataKey ?? randomBytes(32));
  protectDb(db, cipher);
  const audit = auditLog(db, clock);

  const signedIn = requireAuth(db, rules, (userId, reason, ip) =>
    audit({
      actorId: userId,
      subjectId: userId,
      action: `signed out (${reason})`,
      status: 401,
      ip,
    }),
  );
  /**
   * Records every signed-in request: who, which route, which item, whose
   * record and the result. Route patterns and ids only, never the content.
   */
  const audited: Handler = (req, res, next) => {
    const action = `${req.method} ${req.route?.path ?? req.path}`;
    const target = typeof req.params.id === "string" ? req.params.id : null;
    const actorId = req.userId ?? null;
    const ip = req.ip ?? null;
    res.on("finish", () => {
      audit({
        actorId,
        subjectId: (res.locals.auditSubject as string | undefined) ?? actorId,
        action,
        target,
        status: res.statusCode,
        ip,
      });
    });
    next();
  };
  const auth = chain(signedIn, audited);

  return {
    db,
    rules,
    clock,
    /** Now, as an ISO timestamp from the app's clock (tests can move it). */
    stamp: () => new Date(clock()).toISOString(),
    lockout: options.lockout ?? { attempts: 5, minutes: 15 },
    cipher,
    seal: (value: string) => cipher.seal(value),
    sealOrNull: (value: string | null | undefined) =>
      value === null || value === undefined ? null : cipher.seal(value),
    map: mappers(cipher.open),
    audit,
    /** Signed in, and the request is written to the audit log. */
    auth,
    /** Signed in as a clinician. */
    clinicianOnly: chain(auth, requireRole("clinician")),
    /** Signed in as an admin. */
    adminOnly: chain(auth, requireRole("admin")),
    authLimiter: rateLimit({
      windowMs: 15 * 60_000,
      limit: options.authLimit ?? 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { error: "Too many attempts. Try again in a few minutes." },
    }),
    findUser: (id: string) =>
      db.prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined,
    findUserByEmail: (email: string) =>
      db
        .prepare("SELECT * FROM users WHERE email_hash = ?")
        .get(cipher.emailIndex(email)) as Row | undefined,
  };
}

export type AppContext = ReturnType<typeof buildContext>;
