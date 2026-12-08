import { randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import type { AppContext } from "../context.ts";
import { DEFAULT_GOALS, type Row } from "../mappers.ts";
import {
  createSession,
  deleteSession,
  hashPassword,
  verifyPassword,
} from "../security/auth.ts";
import * as v from "../validation.ts";

/** Run once on unknown emails so a wrong email takes as long as a wrong password. */
const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

/** Sign up, sign in (with lockout after repeated wrong passwords), sign out. */
export function authRoutes(ctx: AppContext) {
  const { db, rules, clock, lockout, cipher, seal, stamp, audit, map } = ctx;
  const router = Router();

  router.post("/auth/register", ctx.authLimiter, (req, res) => {
    const body = v.registerBody.parse(req.body);
    if (ctx.findUserByEmail(body.email)) {
      res
        .status(409)
        .json({ error: "An account with this email already exists." });
      return;
    }
    const id = randomUUID();
    const createdAt = stamp();
    db.prepare(
      "INSERT INTO users (id, email, email_hash, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      seal(body.email),
      cipher.emailIndex(body.email),
      seal(body.name),
      hashPassword(body.password),
      createdAt,
    );
    const g = DEFAULT_GOALS;
    db.prepare(
      "INSERT INTO goals (user_id, kcal, protein_g, carbs_g, fat_g, workouts_per_week, note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      g.kcal,
      g.proteinG,
      g.carbsG,
      g.fatG,
      g.workoutsPerWeek,
      null,
      createdAt,
    );
    audit({
      actorId: id,
      subjectId: id,
      action: "account created",
      status: 201,
      ip: req.ip,
    });
    const token = createSession(db, id, rules);
    res.status(201).json({
      token,
      user: map.toUser(ctx.findUser(id) as Row),
    });
  });

  router.post("/auth/login", ctx.authLimiter, (req, res) => {
    const body = v.loginBody.parse(req.body);
    const row = ctx.findUserByEmail(body.email);
    const userId = row ? String(row.id) : null;
    const note = (status: number) =>
      audit({
        actorId: null,
        subjectId: userId,
        action: "sign-in",
        status,
        ip: req.ip,
      });
    const lockedUntil = row?.locked_until
      ? Date.parse(String(row.locked_until))
      : 0;
    if (lockedUntil > clock()) {
      note(429);
      const minutes = Math.max(1, Math.ceil((lockedUntil - clock()) / 60_000));
      res.status(429).json({
        error: `Too many wrong passwords, so this account is locked. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      });
      return;
    }
    const ok = verifyPassword(
      body.password,
      row ? String(row.password_hash) : DUMMY_HASH,
    );
    if (!row || !ok) {
      if (row) {
        const failed = Number(row.failed_logins ?? 0) + 1;
        const lock = failed >= lockout.attempts;
        db.prepare(
          "UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?",
        ).run(
          lock ? 0 : failed,
          lock
            ? new Date(clock() + lockout.minutes * 60_000).toISOString()
            : null,
          String(row.id),
        );
      }
      note(401);
      res.status(401).json({ error: "Email or password is not right." });
      return;
    }
    db.prepare(
      "UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = ?",
    ).run(String(row.id));
    note(200);
    res.json({
      token: createSession(db, String(row.id), rules),
      user: map.toUser(row),
    });
  });

  router.post("/auth/logout", ctx.auth, (req, res) => {
    deleteSession(db, req.token as string);
    res.status(204).end();
  });

  return router;
}
