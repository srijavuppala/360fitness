/**
 * Demo mode: the same calls as the API, answered on this device.
 * Used for the public demo link, so testers can sign up and log meals and
 * workouts without a server. Everything stays in this browser's storage.
 * Demo only: never use it for real health data.
 */
import { addDays, today, weekDays } from "../shared/lib/dates";
import { verifyGoogleToken } from "../features/auth/googleWeb";
import type {
  Api,
  NewWorkout,
  NewWorkoutLog,
  WorkoutLogChange,
} from "./contract";
import { ApiError } from "./http";
import { paginate } from "./pagination";
import {
  isPlan,
  planTargets,
  type GoalPlan,
} from "../features/nutrition/logic/targets";
import {
  checkHealthAnswers,
  HealthInputError,
} from "../features/health/logic/health";
import type {
  Goals,
  HealthProfile,
  Meal,
  NewMeal,
  RecentFood,
  SavedWorkout,
  AccessEvent,
  MyData,
  Summary,
  User,
  WorkoutLog,
} from "./types";

const KEY = "fitness360.demo.v1";

type StoredUser = User & { salt: string; pwHash: string; googleSub?: string };
type Owned = {
  goals: Goals;
  /** Absent in demos saved before health conditions existed. */
  health?: HealthProfile | null;
  meals: (Meal & { createdAt: string })[];
  workouts: (SavedWorkout & { createdAt?: string })[];
  logs: (WorkoutLog & { createdAt: string })[];
};
type Db = {
  users: StoredUser[];
  sessions: Record<string, string>;
  data: Record<string, Owned>;
};

/** The made-up account behind "Look around with sample data". */
export const SAMPLE_EMAIL = "sample@360fitness.demo";

const DEFAULT_GOALS: Goals = {
  kcal: 2000,
  proteinG: 100,
  carbsG: 250,
  fatG: 67,
  workoutsPerWeek: 3,
  note: null,
};

let memory: Db | null = null;

function load(): Db {
  if (memory) return memory;
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) memory = JSON.parse(raw) as Db;
  } catch {
    memory = null;
  }
  memory ??= { users: [], sessions: {}, data: {} };
  return memory;
}

function save() {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(memory));
  } catch {
    // Private browsing can refuse storage; the demo still works for this visit.
  }
}

const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

async function hash(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

let token: string | null = null;
let onUnauthorized: ((message?: string) => void) | undefined;

export function setDemoToken(value: string | null) {
  token = value;
}
export function setDemoUnauthorizedHandler(
  handler: (message?: string) => void,
) {
  onUnauthorized = handler;
}

function me(): { user: StoredUser; data: Owned } {
  const db = load();
  const userId = token ? db.sessions[token] : undefined;
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    if (token) onUnauthorized?.();
    throw new ApiError(401, "Please sign in again.");
  }
  db.data[user.id] ??= {
    goals: { ...DEFAULT_GOALS },
    meals: [],
    workouts: [],
    logs: [],
  };
  return { user, data: db.data[user.id] };
}

const publicUser = ({
  id,
  email,
  name,
  createdAt,
  pwHash,
}: StoredUser): User => ({
  id,
  email,
  name,
  createdAt,
  hasPassword: Boolean(pwHash),
});

/** The same checks the server makes on goals, so the demo behaves alike. */
function goalsProblem(g: Goals) {
  const fields: Record<string, string> = {};
  const whole = (n: unknown, min: number, max: number) =>
    Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  if (!whole(g.kcal, 800, 6000)) fields.kcal = "Between 800 and 6000";
  if (!whole(g.proteinG, 0, 400)) fields.proteinG = "Between 0 and 400";
  if (!whole(g.carbsG, 0, 800)) fields.carbsG = "Between 0 and 800";
  if (!whole(g.fatG, 0, 300)) fields.fatG = "Between 0 and 300";
  if (!whole(g.workoutsPerWeek, 0, 14))
    fields.workoutsPerWeek = "Between 0 and 14";
  if (g.note != null && g.note.length > 280) fields.note = "Keep it short";
  if (g.plan != null && !isPlan(g.plan)) fields.plan = "Check your goal";
  return Object.keys(fields).length
    ? fail(400, "Please check the highlighted fields.", fields)
    : null;
}

/** The same checks the server makes on a meal, so the demo behaves alike. */
function mealProblem(m: Partial<NewMeal>) {
  const fields: Record<string, string> = {};
  if (!m.name?.trim() || !(Number(m.kcal) >= 0) || Number(m.kcal) > 5000)
    fields.name = "Add a name and calories";
  if (m.servings != null && !(m.servings >= 0.25 && m.servings <= 10))
    fields.servings = "Pick a portion between ¼ and 10";
  if (m.foodId != null && !/^[a-z0-9-]{1,40}$/.test(m.foodId))
    fields.foodId = "Use a food id from the list";
  return Object.keys(fields).length
    ? fail(400, "Please check the highlighted fields.", fields)
    : null;
}

const strip = <T extends { createdAt: string }>(row: T) => {
  const copy: Partial<T> = { ...row };
  delete copy.createdAt;
  return copy as Omit<T, "createdAt">;
};

function startSession(user: StoredUser) {
  const db = load();
  const t = id();
  db.sessions[t] = user.id;
  save();
  return { token: t, user: publicUser(user) };
}

/** A week of made-up meals and workouts, ending today, for the sample account. */
export function sampleData(day: string = today()): Owned {
  const stamp = (d: string, hour: number) =>
    `${d}T${String(hour).padStart(2, "0")}:00:00.000Z`;
  const meal = (
    d: string,
    mealType: Meal["mealType"],
    name: string,
    kcal: number,
    p: number | null,
    c: number | null,
    f: number | null,
    hour: number,
  ) => ({
    id: id(),
    date: d,
    mealType,
    name,
    kcal,
    proteinG: p,
    carbsG: c,
    fatG: f,
    createdAt: stamp(d, hour),
  });
  const meals: Owned["meals"] = [];
  for (let back = 6; back >= 1; back--) {
    const d = addDays(day, -back);
    meals.push(
      meal(d, "breakfast", "Oatmeal with berries", 320, 11, 54, 7, 8),
      meal(d, "lunch", "Lentil soup & brown rice", 460, 21, 70, 9, 13),
      back % 2
        ? meal(d, "dinner", "Grilled chicken salad", 450, 38, 18, 24, 19)
        : meal(d, "dinner", "Veggie stir-fry with tofu", 480, 24, 52, 18, 19),
    );
    if (back % 3 === 0)
      meals.push(meal(d, "snack", "Greek yogurt & honey", 220, 15, 30, 4, 16));
  }
  meals.push(
    meal(day, "breakfast", "Oatmeal with berries", 320, 11, 54, 7, 8),
    meal(day, "snack", "Apple with peanut butter", 250, 7, 28, 14, 10),
  );
  const log = (
    d: string,
    title: string,
    refId: string,
    minutes: number,
    status: WorkoutLog["status"],
  ) => ({
    id: id(),
    date: d,
    title,
    minutes,
    source: "template" as const,
    refId,
    status,
    doneAt: status === "done" ? stamp(d, 18) : null,
    createdAt: stamp(d, 7),
  });
  // A made-up patient aiming to lose about half a pound a week.
  const plan: GoalPlan = {
    direction: "lose",
    sex: "female",
    ageYears: 42,
    heightCm: 163,
    weightKg: 79.4,
    targetWeightKg: 72.6,
    activity: "light",
    pace: 0.25,
    units: "us",
  };
  const t = planTargets(plan);
  const target =
    t.status === "ok"
      ? t.targets
      : { kcal: 1800, proteinG: 90, carbsG: 220, fatG: 60 };
  return {
    goals: {
      kcal: target.kcal,
      proteinG: target.proteinG,
      carbsG: target.carbsG,
      fatG: target.fatG,
      workoutsPerWeek: 3,
      note: null,
      plan,
      updatedAt: new Date().toISOString(),
    },
    meals,
    workouts: [],
    logs: [
      log(addDays(day, -5), "Walk & unwind", "t-walk-unwind", 21, "done"),
      log(addDays(day, -3), "Full-body stretch", "t-full-stretch", 10, "done"),
      log(addDays(day, -1), "Walk & unwind", "t-walk-unwind", 21, "done"),
      log(addDays(day, 1), "Gentle yoga flow", "t-gentle-yoga", 9, "planned"),
    ],
  };
}

const done = <T>(value: T) => Promise.resolve(value);

function fail(
  status: number,
  message: string,
  fields?: Record<string, string>,
) {
  return new ApiError(status, message, fields);
}

/** Newest first, ties broken by when it was added and then by id. */
const byDateAdded = (row: { date: string; createdAt: string; id: string }) =>
  `${row.date}|${row.createdAt}|${row.id}`;
const byAdded = (row: { createdAt?: string; id: string }) =>
  `${row.createdAt ?? ""}|${row.id}`;

function stripWorkout(w: SavedWorkout & { createdAt?: string }): SavedWorkout {
  const copy: SavedWorkout & { createdAt?: string } = { ...w };
  delete copy.createdAt;
  return copy;
}

function resetSampleAccount() {
  const db = load();
  let user = db.users.find((u) => u.email === SAMPLE_EMAIL);
  if (!user) {
    user = {
      id: id(),
      email: SAMPLE_EMAIL,
      name: "Sam",
      createdAt: new Date().toISOString(),
      salt: id(),
      pwHash: "",
    };
    db.users.push(user);
  }
  db.data[user.id] = sampleData();
  return startSession(user);
}

/**
 * Demo only: signs in to a made-up sample account, so people can look
 * around without signing up. It starts fresh each time, dated to this week.
 */
export const signInToSample = () => done(resetSampleAccount());

export const demoApi: Api = {
  auth: {
    async register(body) {
      const db = load();
      const email = body.email.trim().toLowerCase();
      const fields: Record<string, string> = {};
      if (!body.name.trim()) fields.name = "Add your first name";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fields.email = "Enter a valid email";
      if (body.password.length < 8)
        fields.password = "Use at least 8 characters";
      if (Object.keys(fields).length)
        throw fail(400, "Please check the highlighted fields.", fields);
      if (db.users.some((u) => u.email === email))
        throw fail(
          409,
          "An account with this email already exists on this device.",
          { email: "Already registered here. Sign in instead." },
        );
      const salt = id();
      const user: StoredUser = {
        id: id(),
        email,
        name: body.name.trim(),
        createdAt: new Date().toISOString(),
        salt,
        pwHash: await hash(body.password, salt),
      };
      db.users.push(user);
      return startSession(user);
    },

    async login(body) {
      const db = load();
      const user = db.users.find(
        (u) => u.email === body.email.trim().toLowerCase(),
      );
      if (
        !user ||
        !user.pwHash ||
        (await hash(body.password, user.salt)) !== user.pwHash
      )
        throw fail(401, "That email and password don't match.");
      return startSession(user);
    },

    async google(body) {
      let who: Awaited<ReturnType<typeof verifyGoogleToken>>;
      try {
        who = await verifyGoogleToken(body.idToken);
      } catch {
        throw fail(
          401,
          "Google sign-in could not be checked. Please try again.",
        );
      }
      const db = load();
      let user =
        db.users.find((u) => u.googleSub === who.sub) ??
        db.users.find((u) => u.email === who.email);
      if (user) user.googleSub ??= who.sub;
      else {
        user = {
          id: id(),
          email: who.email,
          name: who.name.split(" ")[0] || who.email.split("@")[0],
          createdAt: new Date().toISOString(),
          salt: id(),
          pwHash: "",
          googleSub: who.sub,
        };
        db.users.push(user);
      }
      return startSession(user);
    },

    logout() {
      const db = load();
      const uid = token ? db.sessions[token] : undefined;
      if (token) delete db.sessions[token];
      // The sample is made up and starts fresh each time: leave nothing behind.
      const sample = db.users.find(
        (u) => u.id === uid && u.email === SAMPLE_EMAIL,
      );
      if (sample) {
        db.users = db.users.filter((u) => u.id !== sample.id);
        delete db.data[sample.id];
        for (const [t, owner] of Object.entries(db.sessions))
          if (owner === sample.id) delete db.sessions[t];
      }
      save();
      return done(undefined);
    },
  },

  account: {
    me: () => done(publicUser(me().user)),

    update(body) {
      const { user } = me();
      user.name = body.name.trim() || user.name;
      save();
      return done(publicUser(user));
    },

    exportData() {
      const { user, data } = me();
      const strip = <T extends { createdAt?: string }>(x: T) => {
        const { createdAt: _c, ...rest } = x;
        return rest;
      };
      const out: MyData = {
        exportedAt: new Date().toISOString(),
        account: publicUser(user),
        goals: data.goals,
        health: data.health ?? null,
        meals: data.meals.map(strip),
        workouts: data.workouts.map(strip),
        workoutLogs: data.logs.map(strip),
      };
      return done(out);
    },

    // The demo has no other people or server, so nobody else opens a record.
    activity: () => done({ items: [] as AccessEvent[], nextCursor: null }),

    async remove(password) {
      const { user } = me();
      const ok = user.pwHash
        ? (await hash(password, user.salt)) === user.pwHash
        : password === "DELETE";
      if (!ok)
        throw fail(401, "That password is not right.", {
          password: "Check your password",
        });
      const db = load();
      db.users = db.users.filter((u) => u.id !== user.id);
      delete db.data[user.id];
      for (const [t, uid] of Object.entries(db.sessions))
        if (uid === user.id) delete db.sessions[t];
      save();
    },
  },

  goals: {
    get: () => done({ ...me().data.goals }),

    save(body) {
      const { data } = me();
      const problem = goalsProblem(body);
      if (problem) return Promise.reject(problem);
      data.goals = {
        ...body,
        plan: body.plan ?? null,
        updatedAt: new Date().toISOString(),
      };
      save();
      return done({ ...data.goals });
    },
  },

  health: {
    get: () => {
      const h = me().data.health;
      return done(h ? { ...h, conditions: [...h.conditions] } : null);
    },

    save(body) {
      const { data } = me();
      let answers;
      try {
        answers = checkHealthAnswers(body);
      } catch (e) {
        if (e instanceof HealthInputError)
          return Promise.reject(
            fail(400, "Please check the highlighted fields.", {
              [e.field]: e.message,
            }),
          );
        throw e;
      }
      const now = new Date().toISOString();
      data.health = {
        ...answers,
        // The first save records consent; later saves keep that date.
        consentGivenAt: data.health?.consentGivenAt ?? now,
        updatedAt: now,
      };
      save();
      return done({ ...data.health, conditions: [...data.health.conditions] });
    },

    remove() {
      const { data } = me();
      data.health = null;
      save();
      return done(undefined);
    },
  },

  summary: {
    forDay(date): Promise<Summary> {
      const { data } = me();
      const days = weekDays(date);
      const from = days[0];
      const to = days[6];
      const onDay = data.meals.filter((m) => m.date === date);
      const sum = (k: "kcal" | "proteinG" | "carbsG" | "fatG") =>
        Math.round(onDay.reduce((s, m) => s + (m[k] ?? 0), 0) * 10) / 10;
      const logs = data.logs.filter((l) => l.date >= from && l.date <= to);
      const doneOn = (d: string) =>
        logs.filter((l) => l.date === d && l.status === "done").length;
      return done({
        date,
        goals: { ...data.goals },
        eaten: {
          kcal: sum("kcal"),
          proteinG: sum("proteinG"),
          carbsG: sum("carbsG"),
          fatG: sum("fatG"),
        },
        mealsCount: onDay.length,
        workoutsDone: doneOn(date),
        week: {
          from,
          to,
          workoutsDone: logs.filter((l) => l.status === "done").length,
          workoutsPlanned: logs.filter((l) => l.status === "planned").length,
          target: data.goals.workoutsPerWeek,
          days: days.map((d) => ({
            date: d,
            kcal: data.meals
              .filter((m) => m.date === d)
              .reduce((s, m) => s + m.kcal, 0),
            workoutsDone: doneOn(d),
          })),
        },
      });
    },
  },

  meals: {
    onDay: (date) =>
      done(
        me()
          .data.meals.filter((m) => m.date === date)
          .map(strip),
      ),

    history(req) {
      const page = paginate(me().data.meals, byDateAdded, req);
      return done({ ...page, items: page.items.map(strip) });
    },

    recent(): Promise<RecentFood[]> {
      const seen = new Set<string>();
      const out: RecentFood[] = [];
      for (const m of [...me().data.meals].reverse()) {
        const key = `${m.name.toLowerCase()}|${m.kcal}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          name: m.name,
          kcal: m.kcal,
          proteinG: m.proteinG,
          carbsG: m.carbsG,
          fatG: m.fatG,
          foodId: m.foodId ?? null,
          servings: m.servings ?? null,
        });
        if (out.length === 8) break;
      }
      return done(out);
    },

    add(body: NewMeal): Promise<Meal> {
      const { data } = me();
      const problem = mealProblem(body);
      if (problem) return Promise.reject(problem);
      const meal = { ...body, id: id(), createdAt: new Date().toISOString() };
      data.meals.push(meal);
      save();
      return done(strip(meal));
    },

    update(mealId, body): Promise<Meal> {
      const { data } = me();
      const meal = data.meals.find((m) => m.id === mealId);
      if (!meal) return Promise.reject(fail(404, "That meal was not found."));
      const problem = mealProblem({ ...meal, ...body });
      if (problem) return Promise.reject(problem);
      Object.assign(meal, body);
      save();
      return done(strip(meal));
    },

    remove(mealId) {
      const { data } = me();
      if (!data.meals.some((m) => m.id === mealId))
        return Promise.reject(fail(404, "That meal was not found."));
      data.meals = data.meals.filter((m) => m.id !== mealId);
      save();
      return done(undefined);
    },
  },

  workouts: {
    list(req) {
      const page = paginate(me().data.workouts, byAdded, req);
      return done({ ...page, items: page.items.map(stripWorkout) });
    },

    get(workoutId) {
      const found = me().data.workouts.find((w) => w.id === workoutId);
      return found
        ? done(stripWorkout(found))
        : Promise.reject(fail(404, "That workout was not found."));
    },

    save(body: NewWorkout): Promise<SavedWorkout> {
      const { data } = me();
      const workout = {
        ...body,
        id: id(),
        createdAt: new Date().toISOString(),
      };
      data.workouts.push(workout);
      save();
      return done(stripWorkout(workout));
    },

    remove(workoutId) {
      const { data } = me();
      if (!data.workouts.some((w) => w.id === workoutId))
        return Promise.reject(fail(404, "That workout was not found."));
      data.workouts = data.workouts.filter((w) => w.id !== workoutId);
      save();
      return done(undefined);
    },
  },

  workoutLogs: {
    inRange: (from, to) =>
      done(
        me()
          .data.logs.filter((l) => l.date >= from && l.date <= to)
          .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
          .map(strip),
      ),

    history({ status, ...req } = {}) {
      const logs = me().data.logs.filter((l) => !status || l.status === status);
      const page = paginate(logs, byDateAdded, req);
      return done({ ...page, items: page.items.map(strip) });
    },

    add(body: NewWorkoutLog): Promise<WorkoutLog> {
      const { data } = me();
      const now = new Date().toISOString();
      const log = {
        ...body,
        id: id(),
        doneAt: body.status === "done" ? now : null,
        createdAt: now,
      };
      data.logs.push(log);
      save();
      return done(strip(log));
    },

    update(logId, body: WorkoutLogChange): Promise<WorkoutLog> {
      const { data } = me();
      const log = data.logs.find((l) => l.id === logId);
      if (!log) return Promise.reject(fail(404, "That workout was not found."));
      Object.assign(log, body);
      if (body.status === "done" && !log.doneAt)
        log.doneAt = new Date().toISOString();
      if (body.status === "planned") log.doneAt = null;
      save();
      return done(strip(log));
    },

    remove(logId) {
      const { data } = me();
      if (!data.logs.some((l) => l.id === logId))
        return Promise.reject(fail(404, "That workout was not found."));
      data.logs = data.logs.filter((l) => l.id !== logId);
      save();
      return done(undefined);
    },
  },
};
