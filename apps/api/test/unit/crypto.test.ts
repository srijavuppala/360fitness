import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { fieldCipher, isSealed, parseKey } from "../../src/security/crypto.ts";

describe("field encryption", () => {
  const key = randomBytes(32);
  const cipher = fieldCipher(key);

  it("seals text so it can be read back only with the same key", () => {
    const sealed = cipher.seal("Oatmeal with berries");
    assert.ok(isSealed(sealed));
    assert.ok(!sealed.includes("Oatmeal"));
    assert.equal(cipher.open(sealed), "Oatmeal with berries");
    assert.throws(() => fieldCipher(randomBytes(32)).open(sealed));
  });

  it("seals the same text differently each time", () => {
    assert.notEqual(cipher.seal("same"), cipher.seal("same"));
  });

  it("passes through values written before encryption", () => {
    assert.equal(cipher.open("plain old value"), "plain old value");
    assert.equal(isSealed(42), false);
  });

  it("refuses a sealed value that was tampered with", () => {
    const sealed = cipher.seal("2,000 kcal");
    const flipped = sealed.slice(0, -2) + (sealed.endsWith("A") ? "BB" : "AA");
    assert.throws(() => cipher.open(flipped));
  });

  it("indexes emails the same way whatever their case or spaces", () => {
    assert.equal(
      cipher.emailIndex(" Sam@Example.com "),
      cipher.emailIndex("sam@example.com"),
    );
    assert.notEqual(
      cipher.emailIndex("sam@example.com"),
      fieldCipher(randomBytes(32)).emailIndex("sam@example.com"),
    );
  });

  it("only takes a 32-byte base64 key", () => {
    const good = randomBytes(32).toString("base64");
    assert.equal(parseKey(`${good}\n`).length, 32);
    assert.throws(() => parseKey(randomBytes(16).toString("base64")), /32/);
  });
});
