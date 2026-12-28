import { createApp } from "./app.ts";
import { openDb } from "./db.ts";
import { loadDataKey } from "./security/keys.ts";

const production = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";
const file = process.env.DATABASE_FILE ?? "./data/360fitness.db";
const corsOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const number = (value: string | undefined, fallback: number) =>
  value && Number.isFinite(Number(value)) && Number(value) > 0
    ? Number(value)
    : fallback;
const trustProxy = (value: string | undefined) => {
  if (!value) return "loopback";
  if (value === "true") return true;
  if (value === "false") return false;
  return /^\d+$/.test(value) ? Number(value) : value;
};

if (production && corsOrigins.length === 0) {
  console.error(
    "CORS_ORIGINS is required in production: list the web addresses allowed to call the API.",
  );
  process.exit(1);
}

let dataKey: Buffer;
try {
  dataKey = loadDataKey({
    databaseFile: file,
    envKey: process.env.DATA_ENCRYPTION_KEY,
    production,
    warn: (message) => console.warn(message),
  });
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const db = openDb(file);
const app = createApp(db, {
  corsOrigins,
  dataKey,
  session: {
    idleMinutes: number(process.env.SESSION_IDLE_MINUTES, 15),
    maxHours: number(process.env.SESSION_MAX_HOURS, 12),
  },
  // Behind a proxy that ends HTTPS, set TRUST_PROXY to its address or hop count.
  trustProxy: trustProxy(process.env.TRUST_PROXY),
  requireHttps: process.env.REQUIRE_HTTPS
    ? process.env.REQUIRE_HTTPS === "true"
    : production,
});
const server = app.listen(port, host, () => {
  console.log(`360 Fitness API listening on http://${host}:${port}`);
});

const stop = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
