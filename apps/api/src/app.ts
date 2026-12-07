import { randomUUID } from "node:crypto";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { ZodError } from "zod";
import {
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  verifyPassword,
} from "./auth.ts";
import type { DB } from "./db.ts";
import * as v from "./validation.ts";

export type AppOptions = {
  /** Allowed browser origins; empty allows any (tokens are not cookies). */
  corsOrigins?: string[];
  /** Max sign-in/sign-up attempts per IP per 15 minutes. */
  authLimit?: number;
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
const now = () => new Date().toISOString();

const toUser = (r: Row) => ({
  id: r.id,
  email: r.email,
  name: r.name,
  createdAt: r.created_at,
  hasPassword: true,
});
/** The saved plan, or null if there is none or it can't be read. */
const readPlan = (raw: unknown) => {
  if (typeof raw !== "string") return null;
  try {
    const parsed = v.goalPlan.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};
const toGoals = (r: Row | undefined) =>
  r
    ? {
        kcal: r.kcal,
        proteinG: r.protein_g,
        carbsG: r.carbs_g,
        fatG: r.fat_g,
        workoutsPerWeek: r.workouts_per_week,
        note: r.note ?? null,
        plan: readPlan(r.plan_json),
        updatedAt: r.updated_at,
      }
    : { ...DEFAULT_GOALS, updatedAt: null };
const toMeal = (r: Row) => ({
  id: r.id,
  date: r.date,
  mealType: r.meal_type,
  name: r.name,
  kcal: r.kcal,
  proteinG: r.protein_g ?? null,
  carbsG: r.carbs_g ?? null,
  fatG: r.fat_g ?? null,
  foodId: r.food_id ?? null,
  servings: r.servings ?? null,
  createdAt: r.created_at,
});
const toWorkout = (r: Row) => ({
  id: r.id,
  name: r.name,
  goal: r.goal,
  place: r.place,
  minutes: r.minutes,
  exercises: JSON.parse(String(r.exercises_json)),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const toLog = (r: Row) => ({
  id: r.id,
  date: r.date,
  title: r.title,
  minutes: r.minutes,
  source: r.source,
  refId: r.ref_id ?? null,
  status: r.status,
  doneAt: r.done_at ?? null,
  createdAt: r.created_at,
});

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

export function createApp(db: DB, options: AppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", "loopback");
  app.use(helmet());
  app.use(
    cors(
      options.corsOrigins?.length ? { origin: options.corsOrigins } : undefined,
    ),
  );
  app.use(express.json({ limit: "100kb" }));

  const auth = requireAuth(db);
  const authLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: options.authLimit ?? 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in a few minutes." },
  });

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // ---- Accounts ----------------------------------------------------------
  app.post("/auth/register", authLimiter, (req, res) => {
    const body = v.registerBody.parse(req.body);
    const exists = db
      .prepare("SELECT 1 FROM users WHERE email = ?")
      .get(body.email);
    if (exists) {
      res
        .status(409)
        .json({ error: "An account with this email already exists." });
      return;
    }
    const id = randomUUID();
    const createdAt = now();
    db.prepare(
      "INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(id, body.email, body.name, hashPassword(body.password), createdAt);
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
    const token = createSession(db, id);
    res.status(201).json({
      token,
      user: { id, email: body.email, name: body.name, createdAt },
    });
  });

  app.post("/auth/login", authLimiter, (req, res) => {
    const body = v.loginBody.parse(req.body);
    const row = db
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(body.email) as Row | undefined;
    if (!row || !verifyPassword(body.password, String(row.password_hash))) {
      res.status(401).json({ error: "Email or password is not right." });
      return;
    }
    res.json({ token: createSession(db, String(row.id)), user: toUser(row) });
  });

  app.post("/auth/logout", auth, (req, res) => {
    deleteSession(db, req.token as string);
    res.status(204).end();
  });

  app.get("/me", auth, (req, res) => {
    const row = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(uid(req)) as Row;
    res.json(toUser(row));
  });

  app.patch("/me", auth, (req, res) => {
    const body = v.profileBody.parse(req.body);
    db.prepare("UPDATE users SET name = ? WHERE id = ?").run(
      body.name,
      uid(req),
    );
    const row = db
      .prepare("SELECT * FROM users WHERE id = ?")
      .get(uid(req)) as Row;
    res.json(toUser(row));
  });

  /** Deletes the account and every row that belongs to it. */
  app.delete("/me", auth, authLimiter, (req, res) => {
    const body = v.deleteAccountBody.parse(req.body);
    const row = db
      .prepare("SELECT password_hash FROM users WHERE id = ?")
      .get(uid(req)) as Row;
    if (!verifyPassword(body.password, String(row.password_hash))) {
      res.status(403).json({ error: "That password is not right." });
      return;
    }
    db.prepare("DELETE FROM users WHERE id = ?").run(uid(req));
    res.status(204).end();
  });

  // ---- Goals -------------------------------------------------------------
  const getGoals = (userId: string) =>
    toGoals(
      db.prepare("SELECT * FROM goals WHERE user_id = ?").get(userId) as
        | Row
        | undefined,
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
      g.note ?? null,
      g.plan ? JSON.stringify(g.plan) : null,
      now(),
    );
    res.json(getGoals(uid(req)));
  });

  // ---- Meals -------------------------------------------------------------
  app.get("/meals", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    const rows = db
      .prepare(
        "SELECT * FROM meals WHERE user_id = ? AND date = ? ORDER BY created_at",
      )
      .all(uid(req), date) as Row[];
    res.json(rows.map(toMeal));
  });

  /** The person's most recent distinct foods, for one-tap re-logging. */
  app.get("/meals/recent", auth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT name, kcal, protein_g, carbs_g, fat_g, food_id, servings, MAX(created_at) AS last
         FROM meals WHERE user_id = ? GROUP BY lower(name), kcal ORDER BY last DESC LIMIT 8`,
      )
      .all(uid(req)) as Row[];
    res.json(
      rows.map((r) => ({
        name: r.name,
        kcal: r.kcal,
        proteinG: r.protein_g ?? null,
        carbsG: r.carbs_g ?? null,
        fatG: r.fat_g ?? null,
        foodId: r.food_id ?? null,
        servings: r.servings ?? null,
      })),
    );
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
      m.name,
      m.kcal,
      m.proteinG ?? null,
      m.carbsG ?? null,
      m.fatG ?? null,
      m.foodId ?? null,
      m.servings ?? null,
      now(),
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
      String(m.name),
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
    const t = now();
    db.prepare(
      `INSERT INTO workouts (id, user_id, name, goal, place, minutes, exercises_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      w.name,
      w.goal,
      w.place,
      w.minutes,
      JSON.stringify(w.exercises),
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
        w.name,
        w.goal,
        w.place,
        w.minutes,
        JSON.stringify(w.exercises),
        now(),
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
    const t = now();
    db.prepare(
      `INSERT INTO workout_logs (id, user_id, date, title, minutes, source, ref_id, status, done_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      uid(req),
      l.date,
      l.title,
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
    const doneAt = next.status === "done" ? (current.done_at ?? now()) : null;
    db.prepare(
      "UPDATE workout_logs SET date = ?, title = ?, minutes = ?, status = ?, done_at = ? WHERE id = ? AND user_id = ?",
    ).run(
      String(next.date),
      String(next.title),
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
  app.get("/summary", auth, (req, res) => {
    const { date } = v.dateQuery.parse(req.query);
    const week = weekOf(date);
    const goals = getGoals(uid(req));
    const totals = db
      .prepare(
        `SELECT COUNT(*) AS meals, COALESCE(SUM(kcal), 0) AS kcal, COALESCE(SUM(protein_g), 0) AS protein,
                COALESCE(SUM(carbs_g), 0) AS carbs, COALESCE(SUM(fat_g), 0) AS fat
         FROM meals WHERE user_id = ? AND date = ?`,
      )
      .get(uid(req), date) as Row;
    const kcalByDay = new Map(
      (
        db
          .prepare(
            "SELECT date, SUM(kcal) AS kcal FROM meals WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date",
          )
          .all(uid(req), week.from, week.to) as Row[]
      ).map((r) => [String(r.date), Number(r.kcal)]),
    );
    const logs = db
      .prepare(
        "SELECT date, status FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ?",
      )
      .all(uid(req), week.from, week.to) as Row[];
    const doneOn = (d: string) =>
      logs.filter((l) => l.date === d && l.status === "done").length;
    const round = (n: unknown) => Math.round(Number(n) * 10) / 10;
    res.json({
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
    });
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
    console.error(err);
    res.status(500).json({ error: "Something went wrong on our side." });
  });

  return app;
}
