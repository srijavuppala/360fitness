import assert from "node:assert/strict";
import { describe, it } from "node:test";

// The page module imports React Native; read its text without rendering it.
import { readFileSync } from "node:fs";

describe("privacy policy page", () => {
  const src = readFileSync(
    new URL("../src/app/privacy.tsx", import.meta.url),
    "utf8",
  );
  it("covers what Google asks a privacy policy to cover", () => {
    for (const heading of [
      "What you enter",
      "Signing in with Google",
      "Where it’s kept",
      "Who else is involved",
      "Deleting your data",
    ])
      assert.ok(src.includes(heading), heading);
  });
  it("says plainly that it is not for real health records", () => {
    assert.ok(src.includes("isn’t HIPAA compliant"));
    assert.ok(src.includes("doesn’t give medical advice"));
  });
});
