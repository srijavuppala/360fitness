import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  afterText,
  leftText,
  mealBudget,
  mealShare,
  num,
} from "../src/features/nutrition/logic/nutrition";

describe("meal budgets", () => {
  it("splits the day's goal across meals and adds up to the whole day", () => {
    const shares = Object.values(mealShare).reduce((a, b) => a + b, 0);
    assert.equal(Math.round(shares * 100), 100);
    assert.equal(mealBudget(2000, "breakfast"), 500);
    assert.equal(mealBudget(2000, "lunch"), 700);
    assert.equal(mealBudget(2000, "dinner"), 600);
    assert.equal(mealBudget(2000, "snack"), 200);
  });

  it("rounds a budget to the nearest 10 calories", () => {
    assert.equal(mealBudget(1850, "snack"), 190);
    assert.equal(mealBudget(1733, "breakfast"), 430);
  });
});

describe("calories left", () => {
  it("writes numbers with thousands separators", () => {
    assert.equal(num(1030.4), "1,030");
  });

  it("says how much is left, or how far over the goal", () => {
    assert.equal(leftText(420), "420 kcal left today");
    assert.equal(leftText(-150.6), "151 kcal over the goal today");
    assert.equal(leftText(0, "on Monday"), "0 kcal left on Monday");
  });

  it("says what one portion does to the day", () => {
    assert.equal(afterText(500, 350), "Leaves 150 kcal for today");
    assert.equal(afterText(500, 650), "Puts you 150 kcal over the goal today");
    assert.equal(
      afterText(1200, 200, "on Monday"),
      "Leaves 1,000 kcal on Monday",
    );
  });
});
