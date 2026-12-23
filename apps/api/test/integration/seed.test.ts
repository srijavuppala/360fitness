import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, describe, it } from "node:test";
import { seed, SEED_EMAIL } from "../../scripts/seed.ts";

const dir = mkdtempSync(join(tmpdir(), "fitness360-seed-"));
after(() => rmSync(dir, { recursive: true, force: true }));

describe("seeding a new database", () => {
  const file = join(dir, "data", "360fitness.db");

  it("creates the database with a demo account and a week of data", async () => {
    const result = await seed(file);
    assert.equal(result.created, true);
    assert.equal(result.email, SEED_EMAIL);

    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const count = (table: string) =>
        (
          db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as {
            n: number;
          }
        ).n;
      assert.equal(count("users"), 1);
      assert.equal(count("goals"), 1);
      assert.equal(count("meals"), result.meals);
      assert.equal(count("workout_logs"), 3);
      // Sample data is sealed like real data.
      const names = db.prepare("SELECT name FROM meals").all() as {
        name: string;
      }[];
      assert.ok(names.every((m) => m.name.startsWith("enc:v1:")));
    } finally {
      db.close();
    }
  });

  it("adds nothing the second time", async () => {
    const result = await seed(file);
    assert.equal(result.created, false);
  });
});
