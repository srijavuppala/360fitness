import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  byMealType,
  defaultMealType,
  mealPhrase,
  parseGrams,
  parseWhole,
  progress,
  remaining,
} from "../src/features/nutrition/logic/nutrition";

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
    assert.equal(parseWhole("4.5"), 5);
    assert.equal(parseWhole("1,200"), 1200);
    assert.equal(parseWhole("350 cal"), 350);
    assert.equal(parseWhole("350 Calories"), 350);
    assert.equal(parseWhole("30 min"), 30);
    assert.equal(parseWhole("about 300"), null);
    assert.equal(parseWhole(""), null);
    assert.equal(parseGrams(""), null);
    assert.equal(parseGrams("12.5"), 12.5);
    assert.equal(parseGrams("12g"), 12);
    assert.equal(parseGrams("12 grams"), 12);
    assert.equal(parseGrams("12 gm"), 12);
    assert.equal(parseGrams("abc"), "invalid");
  });
});

describe("meal order and wording", () => {
  it("lists a day's meals breakfast to snack, keeping logged order", () => {
    const logged = [
      { id: "1", mealType: "snack" as const },
      { id: "2", mealType: "dinner" as const },
      { id: "3", mealType: "breakfast" as const },
      { id: "4", mealType: "lunch" as const },
      { id: "5", mealType: "breakfast" as const },
    ];
    assert.deepEqual(
      byMealType(logged).map((m) => m.id),
      ["3", "5", "4", "2", "1"],
    );
  });
  it("reads naturally after 'Good for your goal'", () => {
    assert.equal(mealPhrase("breakfast"), "at breakfast");
    assert.equal(mealPhrase("snack"), "for a snack");
  });
});
