import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { loadDataKey } from "../../src/security/keys.ts";

const dir = mkdtempSync(join(tmpdir(), "fitness360-keys-"));
after(() => rmSync(dir, { recursive: true, force: true }));

describe("loading the data key", () => {
  it("uses DATA_ENCRYPTION_KEY when it is set", () => {
    const key = randomBytes(32);
    const loaded = loadDataKey({
      databaseFile: join(dir, "a.db"),
      envKey: key.toString("base64"),
      production: true,
    });
    assert.deepEqual(loaded, key);
  });

  it("refuses to start in production without a key", () => {
    assert.throws(
      () => loadDataKey({ databaseFile: join(dir, "b.db"), production: true }),
      /required in production/,
    );
  });

  it("makes one private development key per database and reuses it", () => {
    const warnings: string[] = [];
    const file = join(dir, "c.db");
    const first = loadDataKey({
      databaseFile: file,
      production: false,
      warn: (m) => warnings.push(m),
    });
    const again = loadDataKey({ databaseFile: file, production: false });
    assert.deepEqual(first, again);
    assert.equal(warnings.length, 1);
    assert.equal(statSync(`${file}.key`).mode & 0o777, 0o600);
  });

  it("creates the data folder on a fresh checkout", () => {
    const file = join(dir, "fresh", "nested", "d.db");
    const key = loadDataKey({ databaseFile: file, production: false });
    assert.equal(key.length, 32);
    assert.equal(statSync(`${file}.key`).isFile(), true);
  });

  it("uses a throwaway key for an in-memory database", () => {
    const a = loadDataKey({ databaseFile: ":memory:", production: false });
    const b = loadDataKey({ databaseFile: ":memory:", production: false });
    assert.equal(a.length, 32);
    assert.notDeepEqual(a, b);
  });
});
