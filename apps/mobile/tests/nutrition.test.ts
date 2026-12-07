import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  defaultMealType,
  parseGrams,
  parseWhole,
  progress,
  remaining,
} from "../src/lib/nutrition";

describe("nutrition helpers", () => {
  it("picks the meal slot from the time of day", () => {
    assert.equal(defaultMealType(8), "breakfast");
    assert.equal(defaultMealType(13), "lunch");
    assert.equal(defaultMealType(19), "dinner");
    assert.equal(defaultMealType(23), "snack");
    assert.equal(defaultMealType(2), "snack");
  });

  it("clamps progress and handles missing goals", () => {
    assert.equal(progress(50, 100), 0.5);
    assert.equal(progress(150, 100), 1);
    assert.equal(progress(10, 0), 0);
    assert.equal(remaining(1500, 2000), 500);
    assert.equal(remaining(2200, 2000), -200);
  });

  it("reads typed numbers", () => {
    assert.equal(parseWhole("420"), 420);
    assert.equal(parseWhole(" 420 kcal"), 420);
    assert.equal(parseWhole("4.5"), null);
    assert.equal(parseWhole(""), null);
    assert.equal(parseGrams(""), null);
    assert.equal(parseGrams("12.5"), 12.5);
    assert.equal(parseGrams("12g"), 12);
    assert.equal(parseGrams("abc"), "invalid");
  });
});
