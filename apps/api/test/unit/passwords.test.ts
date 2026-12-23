import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "../../src/security/auth.ts";

describe("passwords", () => {
  it("stores a salted scrypt hash, never the password", () => {
    const stored = hashPassword("correct horse");
    assert.match(stored, /^scrypt\$[^$]+\$[^$]+$/);
    assert.ok(!stored.includes("correct horse"));
    assert.notEqual(stored, hashPassword("correct horse"));
  });

  it("accepts the right password and refuses others", () => {
    const stored = hashPassword("correct horse");
    assert.equal(verifyPassword("correct horse", stored), true);
    assert.equal(verifyPassword("Correct horse", stored), false);
  });

  it("refuses stored values in an unknown format", () => {
    assert.equal(verifyPassword("x", "plain"), false);
    assert.equal(verifyPassword("x", "bcrypt$a$b"), false);
  });
});
