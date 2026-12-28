/**
 * Creates the database (if it isn't there yet) and fills it with one demo
 * account and a week of made-up meals and workouts, so a fresh install has
 * something to look at:
 *
 *   npm run seed
 *
 * It goes through the real API in this process, so every rule, check and
 * encryption step applies, exactly as if someone used the app. Running it
 * again does nothing once the demo account exists. Never on a production
 * server: those hold real people's health data.
 *
 * Settings: DATABASE_FILE and DATA_ENCRYPTION_KEY as for the server, and
 * SEED_EMAIL / SEED_PASSWORD for the demo sign-in.
 */
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db.ts";
import { loadDataKey } from "../src/security/keys.ts";

export const SEED_EMAIL = process.env.SEED_EMAIL ?? "demo@example.com";
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "demo-password-360";

/** YYYY-MM-DD for `daysAgo` days before today, in this machine's time zone. */
function dayOffset(daysAgo: number) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const week = [
  [
    {
      mealType: "breakfast",
      name: "Oatmeal with banana",
      kcal: 350,
      proteinG: 10,
      carbsG: 64,
      fatG: 6,
    },
    {
      mealType: "lunch",
      name: "Chicken rice bowl",
      kcal: 620,
      proteinG: 42,
      carbsG: 70,
      fatG: 16,
    },
    {
      mealType: "dinner",
      name: "Dal, rice and salad",
      kcal: 540,
      proteinG: 22,
      carbsG: 88,
      fatG: 11,
    },
  ],
  [
    {
      mealType: "breakfast",
      name: "Greek yogurt and berries",
      kcal: 240,
      proteinG: 20,
      carbsG: 28,
      fatG: 5,
    },
    {
      mealType: "lunch",
      name: "Turkey sandwich",
      kcal: 480,
      proteinG: 30,
      carbsG: 46,
      fatG: 18,
    },
    {
      mealType: "snack",
      name: "Apple and peanut butter",
      kcal: 280,
      proteinG: 7,
      carbsG: 30,
      fatG: 16,
    },
    {
      mealType: "dinner",
      name: "Salmon, potatoes and greens",
      kcal: 610,
      proteinG: 38,
      carbsG: 45,
      fatG: 28,
    },
  ],
] as const;

export async function seed(databaseFile: string, envKey?: string) {
  const dataKey = loadDataKey({
    databaseFile,
    envKey,
    production: false,
    warn: (message) => console.warn(message),
  });
  const db = openDb(databaseFile);
  const server = createApp(db, { dataKey, authLimit: 1000 }).listen(
    0,
    "127.0.0.1",
  );
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const call = async (
    method: string,
    path: string,
    body?: unknown,
    token?: string,
  ) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : undefined };
  };
  const must = async (
    method: string,
    path: string,
    body: unknown,
    token: string,
  ) => {
    const res = await call(method, path, body, token);
    if (res.status >= 300)
      throw new Error(`${method} ${path} failed: ${JSON.stringify(res.body)}`);
    return res.body;
  };

  try {
    const signUp = await call("POST", "/auth/register", {
      email: SEED_EMAIL,
      password: SEED_PASSWORD,
      name: "Demo Person",
    });
    if (signUp.status === 409) return { created: false, email: SEED_EMAIL };
    if (signUp.status !== 201)
      throw new Error(`Sign-up failed: ${JSON.stringify(signUp.body)}`);
    const token = signUp.body.token as string;

    await must(
      "PUT",
      "/goals",
      {
        kcal: 1900,
        proteinG: 86,
        carbsG: 247,
        fatG: 63,
        workoutsPerWeek: 3,
        note: "Sample goal: lose 0.5 kg a week",
        plan: {
          direction: "lose",
          sex: "female",
          ageYears: 28,
          heightCm: 165,
          weightKg: 70,
          targetWeightKg: 64,
          activity: "light",
          pace: 0.5,
          units: "metric",
        },
      },
      token,
    );

    let meals = 0;
    for (let daysAgo = 0; daysAgo < 7; daysAgo++)
      for (const meal of week[daysAgo % week.length]) {
        await must(
          "POST",
          "/meals",
          { date: dayOffset(daysAgo), ...meal },
          token,
        );
        meals++;
      }

    const workout = await must(
      "POST",
      "/workouts",
      {
        name: "Full body at home",
        goal: "build-muscle",
        place: "home",
        minutes: 30,
        exercises: [
          { name: "Squats", muscle: "Legs", sets: 3, reps: 12 },
          { name: "Push-ups", muscle: "Chest", sets: 3, reps: 10 },
          { name: "Plank", muscle: "Core", sets: 3, seconds: 40 },
        ],
      },
      token,
    );
    const sessions = [
      { daysAgo: 5, status: "done" },
      { daysAgo: 3, status: "done" },
      { daysAgo: -1, status: "planned" },
    ];
    for (const s of sessions)
      await must(
        "POST",
        "/workout-logs",
        {
          date: dayOffset(s.daysAgo),
          title: "Full body at home",
          minutes: 30,
          source: "custom",
          refId: workout.id,
          status: s.status,
        },
        token,
      );

    await must("POST", "/auth/logout", undefined, token);
    return {
      created: true,
      email: SEED_EMAIL,
      meals,
      workouts: 1,
      sessions: sessions.length,
    };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.env.NODE_ENV === "production") {
    console.error(
      "Refusing to seed: NODE_ENV is production, and sample data doesn't belong next to real health data.",
    );
    process.exit(1);
  }
  const file = process.env.DATABASE_FILE ?? "./data/360fitness.db";
  seed(file, process.env.DATA_ENCRYPTION_KEY)
    .then((result) => {
      if (!result.created)
        console.log(`${result.email} already exists; nothing to add.`);
      else
        console.log(
          `Database ready at ${file}. Sign in as ${result.email} (password in SEED_PASSWORD, default demo-password-360): ${result.meals} meals, ${result.workouts} saved workout, ${result.sessions} sessions.`,
        );
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
