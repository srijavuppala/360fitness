import { createApp } from "./app.ts";
import { openDb } from "./db.ts";

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "0.0.0.0";
const file = process.env.DATABASE_FILE ?? "./data/360fitness.db";
const corsOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const db = openDb(file);
const server = createApp(db, { corsOrigins }).listen(port, host, () => {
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
