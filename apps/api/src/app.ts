import { randomBytes, randomUUID } from "node:crypto";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { ZodError } from "zod";
import { auditLog } from "./audit.ts";
import {
  createSession,
  DEFAULT_SESSION_RULES,
  deleteAllSessions,
  deleteSession,
  hashPassword,
  requireAuth,
  requireRole,
  type SessionRules,
  verifyPassword,
} from "./auth.ts";
import { fieldCipher } from "./crypto.ts";
import type { DB } from "./db.ts";
import { protectDb } from "./protect.ts";
import * as v from "./validation.ts";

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

export const DEFAULT_GOALS = {
  kcal: 2000,
  proteinG: 100,
  carbsG: 250,
  fatG: 67,
  workoutsPerWeek: 3,
  note: null as string | null,
  plan: null,
};

type Row = Record<string, unknown>;

/** Turns rows into API objects, opening sealed text on the way out. */
function mappers(open: (value: unknown) => string) {
  const openOrNull = (value: unknown) =>
    value === null || value === undefined ? null : open(value);
  /** The saved plan, or null if there is none or it can't be read. */
  const readPlan = (raw: unknown) => {
    if (typeof raw !== "string") return null;
    try {
      const parsed = v.goalPlan.safeParse(JSON.parse(open(raw)));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };
  return {
    toUser: (r: Row) => ({
      id: r.id,
      email: open(r.email),
      name: open(r.name),
      role: r.role ?? "patient",
      createdAt: r.created_at,
      hasPassword: true,
    }),
    toGoals: (r: Row | undefined) =>
      r
        ? {
            kcal: r.kcal,
            proteinG: r.protein_g,
            carbsG: r.carbs_g,
            fatG: r.fat_g,
            workoutsPerWeek: r.workouts_per_week,
            note: openOrNull(r.note),
            plan: readPlan(r.plan_json),
            updatedAt: r.updated_at,
          }
        : { ...DEFAULT_GOALS, updatedAt: null },
    toMeal: (r: Row) => ({
      id: r.id,
      date: r.date,
      mealType: r.meal_type,
      name: open(r.name),
      kcal: r.kcal,
      proteinG: r.protein_g ?? null,
      carbsG: r.carbs_g ?? null,
      fatG: r.fat_g ?? null,
      foodId: r.food_id ?? null,
      servings: r.servings ?? null,
      createdAt: r.created_at,
    }),
    toWorkout: (r: Row) => ({
      id: r.id,
      name: open(r.name),
      goal: r.goal,
      place: r.place,
      minutes: r.minutes,
      exercises: JSON.parse(open(r.exercises_json)),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }),
    toLog: (r: Row) => ({
      id: r.id,
      date: r.date,
      title: open(r.title),
      minutes: r.minutes,
      source: r.source,
      refId: r.ref_id ?? null,
      status: r.status,
      doneAt: r.done_at ?? null,
      createdAt: r.created_at,
    }),
  };
}

/** Monday-to-Sunday week containing the given YYYY-MM-DD day. */
export function weekOf(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(d.getTime() + (i - offset) * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );
  return { from: days[0], to: days[6], days };
}

const uid = (req: Request) => req.userId as string;

type Handler = (req: Request, res: Response, next: NextFunction) => void;
/** Runs middleware one after another, as one. */
const chain =
  (...steps: Handler[]): Handler =>
  (req, res, next) => {
    const run = (i: number) => (err?: unknown) => {
      if (err) return next(err);
      if (i === steps.length) return next();
      steps[i](req, res, run(i + 1));
    };
    run(0)();
  };

/** Run once on unknown emails so a wrong email takes as long as a wrong password. */
const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

export function createApp(db: DB, options: AppOptions = {}) {
  const rules: SessionRules = { ...DEFAULT_SESSION_RULES, ...options.session };
  const clock = rules.now;
  const stamp = () => new Date(clock()).toISOString();
  const lockout = options.lockout ?? { attempts: 5, minutes: 15 };
  const cipher = fieldCipher(options.dataKey ?? randomBytes(32));
  protectDb(db, cipher);
  const seal = (value: string) => cipher.seal(value);
  const sealOrNull = (value: string | null | undefined) =>
    value === null || value === undefined ? null : cipher.seal(value);
  const { toUser, toGoals, toMeal, toWorkout, toLog } = mappers(cipher.open);
  const audit = auditLog(db, clock);

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", options.trustProxy ?? "loopback");
  app.use(helmet());
  if (options.requireHttps)
    app.use((req, res, next) => {
      if (req.secure || req.path === "/health") return next();
      res.status(403).json({ error: "Please use https." });
    });
  app.use(
    cors(
      options.corsOrigins?.length ? { origin: options.corsOrigins } : undefined,
    ),
  );
  app.use(express.json({ limit: "100kb" }));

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
  const audited = (req: Request, res: Response, next: NextFunction) => {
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
  const authLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: options.authLimit ?? 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in a few minutes." },
  });

  const findUserByEmail = (email: string) =>
    db
      .prepare("SELECT * FROM users WHERE email_hash = ?")
      .get(cipher.emailIndex(email)) as Row | undefined;
  const findUser = (id: string) =>
    db.prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined;

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // ---- Accounts ----------------------------------------------------------
  app.post("/auth/register", authLimiter, (req, res) => {
    const body = v.registerBody.parse(req.body);
    if (findUserByEmail(body.email)) {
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
      user: toUser(findUser(id) as Row),
    });
  });

  app.post("/auth/login", authLimiter, (req, res) => {
    const body = v.loginBody.parse(req.body);
    const row = findUserByEmail(body.email);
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
      user: toUser(row),
    });
  });

  app.post("/auth/logout", auth, (req, res) => {
    deleteSession(db, req.token as string);
    res.status(204).end();
  });

  app.get("/me", auth, (req, res) => {
    res.json(toUser(findUser(uid(req)) as Row));
  });

  app.patch("/me", auth, (req, res) => {
    const body = v.profileBody.parse(req.body);
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(
      seal(body.name),
      uid(req),
    );
    res.json(toUser(findUser(uid(req)) as Row));
  });

  /** Deletes the account and every row that belongs to it. */
  app.delete("/me", auth, authLimiter, (req, res) => {
    const body = v.deleteAccountBody.parse(req.body);
    const row = findUser(uid(req)) as Row;
    if (!verifyPassword(body.password, String(row.password_hash))) {
      res.status(403).json({ error: "That password is not right." });
      return;
    }
    deleteAllSessions(db, uid(req));
    db.prepare("DELETE FROM users WHERE id = ?").run(uid(req));
    res.status(204).end();
  });

  /** Everything stored about this person, as one JSON file. */
  app.get("/me/export", auth, (req, res) => {
    const id = uid(req);
    const all = (sql: string) => db.prepare(sql).all(id) as Row[];
    res.attachment("360fitness-my-data.json");
    res.json({
      exportedAt: stamp(),
      account: toUser(findUser(id) as Row),
      goals: getGoals(id),
      meals: all(
        "SELECT * FROM meals WHERE user_id = ? ORDER BY date, created_at",
      ).map(toMeal),
      workouts: all(
        "SELECT * FROM workouts WHERE user_id = ? ORDER BY created_at",
      ).map(toWorkout),
      workoutLogs: all(
        "SELECT * FROM workout_logs WHERE user_id = ? ORDER BY date, created_at",
      ).map(toLog),
      careTeam: careTeamOf(id),
    });
  });

  /** Who opened or changed this person's record, newest first. */
  app.get("/me/audit", auth, (req, res) => {
    const id = uid(req);
    const rows = db
      .prepare(
        `SELECT a.at, a.action, a.target, a.status, a.actor_id, u.name AS actor_name
         FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.subject_id = ? OR a.actor_id = ?
         ORDER BY a.id DESC LIMIT 200`,
      )
      .all(id, id) as Row[];
    res.json(
      rows.map((r) => ({
        at: r.at,
        action: r.action,
        target: r.target ?? null,
        status: r.status,
        by:
          r.actor_id === id
            ? "you"
            : r.actor_name
              ? cipher.open(r.actor_name)
              : r.actor_id
                ? "a deleted account"
                : "not signed in",
      })),
    );
  });

  // ---- Care team: the clinicians a patient chose to share with -----------
  const careTeamOf = (patientId: string) =>
    (
      db
        .prepare(
          `SELECT u.id, u.name, u.email, c.granted_at FROM care_team c
           JOIN users u ON u.id = c.clinician_id
           WHERE c.patient_id = ? ORDER BY c.granted_at`,
        )
        .all(patientId) as Row[]
    ).map((r) => ({
      id: r.id,
      name: cipher.open(r.name),
      email: cipher.open(r.email),
      grantedAt: r.granted_at,
    }));

  app.get("/me/care-team", auth, (req, res) => {
    res.json(careTeamOf(uid(req)));
  });

  app.post("/me/care-team", auth, (req, res) => {
    const body = v.careTeamBody.parse(req.body);
    const clinician = findUserByEmail(body.email);
    if (
      !clinician ||
      clinician.role !== "clinician" ||
      clinician.id === uid(req)
    ) {
      res.status(404).json({ error: "No clinician account uses that email." });
      return;
    }
    db.prepare(
      "INSERT OR IGNORE INTO care_team (patient_id, clinician_id, granted_at) VALUES (?, ?, ?)",
    ).run(uid(req), String(clinician.id), stamp());
    res.status(201).json(careTeamOf(uid(req)));
  });

  app.delete("/me/care-team/:id", auth, (req, res) => {
    const result = db
      .prepare(
        "DELETE FROM care_team WHERE patient_id = ? AND clinician_id = ?",
      )
      .run(uid(req), String(req.params.id));
    res.status(result.changes ? 204 : 404).end();
  });

  // ---- Clinicians: read-only view of patients who shared with them -------
  const clinicianOnly = chain(auth, requireRole("clinician"));
  /** The patient's id if they shared with this clinician; else answers 404. */
  const sharedPatient = (req: Request, res: Response) => {
    const patientId = String(req.params.id);
    res.locals.auditSubject = patientId;
    const ok = db
      .prepare(
        "SELECT 1 FROM care_team WHERE patient_id = ? AND clinician_id = ?",
      )
      .get(patientId, uid(req));
    if (!ok) {
      res.status(404).json({ error: "Patient not found." });
      return null;
    }
    return patientId;
  };

  app.get("/patients", clinicianOnly, (req, res) => {
    const rows = db
      .prepare(
        `SELECT u.id, u.name, c.granted_at FROM care_team c
         JOIN users u ON u.id = c.patient_id
         WHERE c.clinician_id = ? ORDER BY c.granted_at`,
      )
      .all(uid(req)) as Row[];
    res.json(
      rows.map((r) => ({
        id: r.id,
        name: cipher.open(r.name),
        sharedAt: r.granted_at,
      })),
    );
  });

  app.get("/patients/:id/summary", clinicianOnly, (req, res) => {
    const patientId = sharedPatient(req, res);
    if (!patientId) return;
    const { date } = v.dateQuery.parse(req.query);
    res.json(summaryFor(patientId, date));
  });

  app.get("/patients/:id/meals", clinicianOnly, (req, res) => {
    const patientId = sharedPatient(req, res);
    if (!patientId) return;
    const { date } = v.dateQuery.parse(req.query);
    res.json(mealsOn(patientId, date));
  });

  // ---- Admins: the audit log, without any health data --------------------
  app.get("/admin/audit", auth, requireRole("admin"), (req, res) => {
    const { userId } = v.auditQuery.parse(req.query);
    const rows = (
      userId
        ? db
            .prepare(
              "SELECT * FROM audit_log WHERE subject_id = ? OR actor_id = ? ORDER BY id DESC LIMIT 500",
            )
            .all(userId, userId)
        : db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT 500").all()
    ) as Row[];
    res.json(
      rows.map((r) => ({
        id: r.id,
        at: r.at,
        actorId: r.actor_id ?? null,
        subjectId: r.subject_id ?? null,
        action: r.action,
        target: r.target ?? null,
        status: r.status,
        ip: r.ip ?? null,
      })),
    );
  });

  // ---- Goals -------------------------------------------------------------
  const getGoals = (userId: string) =>
    toGoals(
      db.prepare("SELECT * FROM goals WHERE user_id = ?").get(userId) as
        Row | undefined,
    );

  app.get("/goals", auth, (req, res) => {
    res.json(getGoals(uid(req)));
  });

  app.put("/goals", auth, (req, res) => {
    const g = v.goalsBody.parse(req.body);
    db.prepare(
      `INSERT INTO goals (user_id, kcal, protein_g, carbs_g, fat_g, workouts_per_week, note, plan_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET kcal = excluded.kcal, protein_g = excluded.protein_g,
         carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
         workouts_per_week = excluded.workouts_per_week, note = excluded.note,
         plan_json = excluded.plan_json, updated_at = excluded.updated_at`,
    ).run(
      uid(req),
      g.kcal,
      g.proteinG,
      g.carbsG,
      g.fatG,
      g.workoutsPerWeek,
      sealOrNull(g.note),
      g.plan ? seal(JSON.stringify(g.plan)) : null,
      stamp(),
    );
    res.json(getGoals(uid(req)));
  });

  // ---- Meals -------------------------------------------------------------
  const mealsOn = (userId: string, date: string) =>
    (
      db
        .prepare(
          "SELECT * FROM meals WHERE user_id = ? AND date = ? ORDER BY created_at",
        )
        .all(userId, date) as Row[]
    ).map(toMeal);

  app.get("/meals", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    res.json(mealsOn(uid(req), date));
  });

  /** The person's most recent distinct foods, for one-tap re-logging. */
  app.get("/meals/recent", auth, (req, res) => {
    // Names are sealed, so the grouping happens here rather than in SQL.
    const rows = db
      .prepare(
        "SELECT * FROM meals WHERE user_id = ? ORDER BY created_at DESC LIMIT 500",
      )
      .all(uid(req)) as Row[];
    const seen = new Set<string>();
    const recent = [];
    for (const row of rows) {
      const meal = toMeal(row);
      const key = `${meal.name.toLowerCase()}|${String(meal.kcal)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      recent.push({
        name: meal.name,
        kcal: meal.kcal,
        proteinG: meal.proteinG,
        carbsG: meal.carbsG,
        fatG: meal.fatG,
        foodId: meal.foodId,
        servings: meal.servings,
      });
      if (recent.length === 8) break;
    }
    res.json(recent);
  });

  app.post("/meals", auth, (req, res) => {
    const m = v.mealBody.parse(req.body);
    const id = randomUUID();
    db.prepare(
      `INSERT INTO meals (id, user_id, date, meal_type, name, kcal, protein_g, carbs_g, fat_g, food_id, servings, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      m.date,
      m.mealType,
      seal(m.name),
      m.kcal,
      m.proteinG ?? null,
      m.carbsG ?? null,
      m.fatG ?? null,
      m.foodId ?? null,
      m.servings ?? null,
      stamp(),
    );
    res
      .status(201)
      .json(
        toMeal(db.prepare("SELECT * FROM meals WHERE id = ?").get(id) as Row),
      );
  });

  const ownMeal = (req: Request) =>
    db
      .prepare("SELECT * FROM meals WHERE id = ? AND user_id = ?")
      .get(String(req.params.id), uid(req)) as Row | undefined;

  app.patch("/meals/:id", auth, (req, res) => {
    const current = ownMeal(req);
    if (!current) {
      res.status(404).json({ error: "Meal not found." });
      return;
    }
    const m = { ...toMeal(current), ...v.mealPatch.parse(req.body) };
    db.prepare(
      `UPDATE meals SET date = ?, meal_type = ?, name = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?,
         food_id = ?, servings = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      String(m.date),
      String(m.mealType),
      seal(String(m.name)),
      Number(m.kcal),
      (m.proteinG as number | null) ?? null,
      (m.carbsG as number | null) ?? null,
      (m.fatG as number | null) ?? null,
      (m.foodId as string | null) ?? null,
      (m.servings as number | null) ?? null,
      String(current.id),
      uid(req),
    );
    res.json(toMeal(ownMeal(req) as Row));
  });

  app.delete("/meals/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM meals WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  // ---- Saved workouts ----------------------------------------------------
  app.get("/workouts", auth, (req, res) => {
    const rows = db
      .prepare(
        "SELECT * FROM workouts WHERE user_id = ? ORDER BY created_at DESC",
      )
      .all(uid(req)) as Row[];
    res.json(rows.map(toWorkout));
  });

  app.post("/workouts", auth, (req, res) => {
    const w = v.workoutBody.parse(req.body);
    const id = randomUUID();
    const t = stamp();
    db.prepare(
      `INSERT INTO workouts (id, user_id, name, goal, place, minutes, exercises_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      seal(w.name),
      w.goal,
      w.place,
      w.minutes,
      seal(JSON.stringify(w.exercises)),
      t,
      t,
    );
    res
      .status(201)
      .json(
        toWorkout(
          db.prepare("SELECT * FROM workouts WHERE id = ?").get(id) as Row,
        ),
      );
  });

  app.put("/workouts/:id", auth, (req, res) => {
    const w = v.workoutBody.parse(req.body);
    const result = db
      .prepare(
        `UPDATE workouts SET name = ?, goal = ?, place = ?, minutes = ?, exercises_json = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
      )
      .run(
        seal(w.name),
        w.goal,
        w.place,
        w.minutes,
        seal(JSON.stringify(w.exercises)),
        stamp(),
        String(req.params.id),
        uid(req),
      );
    if (!result.changes) {
      res.status(404).json({ error: "Workout not found." });
      return;
    }
    res.json(
      toWorkout(
        db
          .prepare("SELECT * FROM workouts WHERE id = ?")
          .get(String(req.params.id)) as Row,
      ),
    );
  });

  app.delete("/workouts/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM workouts WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  // ---- Workout log (planned and done sessions) ---------------------------
  app.get("/workout-logs", auth, (req, res) => {
    const { from, to } = v.rangeQuery.parse(req.query);
    const rows = db
      .prepare(
        "SELECT * FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, created_at",
      )
      .all(uid(req), from, to) as Row[];
    res.json(rows.map(toLog));
  });

  app.post("/workout-logs", auth, (req, res) => {
    const l = v.workoutLogBody.parse(req.body);
    const id = randomUUID();
    const t = stamp();
    db.prepare(
      `INSERT INTO workout_logs (id, user_id, date, title, minutes, source, ref_id, status, done_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      l.date,
      seal(l.title),
      l.minutes,
      l.source,
      l.refId ?? null,
      l.status,
      l.status === "done" ? t : null,
      t,
    );
    res
      .status(201)
      .json(
        toLog(
          db.prepare("SELECT * FROM workout_logs WHERE id = ?").get(id) as Row,
        ),
      );
  });

  app.patch("/workout-logs/:id", auth, (req, res) => {
    const current = db
      .prepare("SELECT * FROM workout_logs WHERE id = ? AND user_id = ?")
      .get(String(req.params.id), uid(req)) as Row | undefined;
    if (!current) {
      res.status(404).json({ error: "Workout not found." });
      return;
    }
    const patch = v.workoutLogPatch.parse(req.body);
    const next = { ...toLog(current), ...patch };
    const doneAt = next.status === "done" ? (current.done_at ?? stamp()) : null;
    db.prepare(
      "UPDATE workout_logs SET date = ?, title = ?, minutes = ?, status = ?, done_at = ? WHERE id = ? AND user_id = ?",
    ).run(
      String(next.date),
      seal(String(next.title)),
      Number(next.minutes),
      String(next.status),
      doneAt as string | null,
      String(current.id),
      uid(req),
    );
    res.json(
      toLog(
        db
          .prepare("SELECT * FROM workout_logs WHERE id = ?")
          .get(String(current.id)) as Row,
      ),
    );
  });

  app.delete("/workout-logs/:id", auth, (req, res) => {
    const result = db
      .prepare("DELETE FROM workout_logs WHERE id = ? AND user_id = ?")
      .run(String(req.params.id), uid(req));
    res.status(result.changes ? 204 : 404).end();
  });

  // ---- Summary for Today and Diary ---------------------------------------
  function summaryFor(userId: string, date: string) {
    const week = weekOf(date);
    const goals = getGoals(userId);
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS meals, COALESCE(SUM(kcal), 0) AS kcal, COALESCE(SUM(protein_g), 0) AS protein,
                COALESCE(SUM(carbs_g), 0) AS carbs, COALESCE(SUM(fat_g), 0) AS fat
         FROM meals WHERE user_id = ? AND date = ?`,
      )
      .get(userId, date) as Row;
    const kcalByDay = new Map(
      (
        db
          .prepare(
            "SELECT date, SUM(kcal) AS kcal FROM meals WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date",
          )
          .all(userId, week.from, week.to) as Row[]
      ).map((r) => [String(r.date), Number(r.kcal)]),
    );
    const logs = db
      .prepare(
        "SELECT date, status FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ?",
      )
      .all(userId, week.from, week.to) as Row[];
    const doneOn = (d: string) =>
      logs.filter((l) => l.date === d && l.status === "done").length;
    const round = (n: unknown) => Math.round(Number(n) * 10) / 10;
    return {
      date,
      goals,
      eaten: {
        kcal: Number(totals.kcal),
        proteinG: round(totals.protein),
        carbsG: round(totals.carbs),
        fatG: round(totals.fat),
      },
      mealsCount: Number(totals.meals),
      workoutsDone: doneOn(date),
      week: {
        from: week.from,
        to: week.to,
        workoutsDone: logs.filter((l) => l.status === "done").length,
        workoutsPlanned: logs.filter((l) => l.status === "planned").length,
        target: goals.workoutsPerWeek,
        days: week.days.map((d) => ({
          date: d,
          kcal: kcalByDay.get(d) ?? 0,
          workoutsDone: doneOn(d),
        })),
      },
    };
  }

  app.get("/summary", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    res.json(summaryFor(uid(req), date));
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: "Please check the highlighted fields.",
        fields: Object.fromEntries(
          err.issues.map((i) => [i.path.join(".") || "body", i.message]),
        ),
      });
      return;
    }
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) {
      res.status(status).json({ error: "That request could not be read." });
      return;
    }
    // Log what failed, not the request: bodies can hold health data.
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    res.status(500).json({ error: "Something went wrong on our side." });
  });

  return app;
}
