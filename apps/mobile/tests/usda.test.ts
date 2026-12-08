import assert from "node:assert/strict";
import { test } from "node:test";
import { foods } from "../src/features/nutrition/logic/foods";
import { usdaReference } from "../src/features/nutrition/logic/usdaReference";

test("every food's calories add up from its protein, carbs and fat", () => {
  // 4 kcal per g of protein and carbs, 9 per g of fat. Fruit and vegetables
  // run a little high because fiber counts as carbs here, so allow 20%.
  for (const f of foods) {
    const fromMacros = 4 * f.proteinG + 4 * f.carbsG + 9 * f.fatG;
    assert.ok(
      Math.abs(fromMacros - f.kcal) <= Math.max(15, f.kcal * 0.2),
      `${f.name}: ${f.kcal} kcal, but its macros add up to ${Math.round(fromMacros)}`,
    );
  }
});

test("foods matched to USDA FoodData Central have USDA's protein, carbs and fat", () => {
  const ids = Object.keys(usdaReference);
  assert.equal(ids.length, 14);
  for (const id of ids) {
    const food = foods.find((f) => f.id === id);
    assert.ok(food, `${id} is in the food list`);
    const ref = usdaReference[id];
    assert.ok(ref.fdcId > 0);
    if (ref.kept) continue;
    // Compare at the weight our serving's calories imply.
    const grams = (food.kcal / ref.per100g.kcal) * 100;
    for (const key of ["proteinG", "carbsG", "fatG"] as const) {
      const usda = (ref.per100g[key] * grams) / 100;
      assert.ok(
        Math.abs(food[key] - usda) <= Math.max(1.5, usda * 0.15),
        `${food.name} ${key}: ${food[key]} vs USDA ${usda.toFixed(1)}`,
      );
    }
  }
});

test("a roti, the one serving given in grams, matches USDA's calories too", () => {
  const roti = foods.find((f) => f.id === "roti")!;
  assert.match(roti.serving, /40 g/);
  const usda = (usdaReference.roti.per100g.kcal * 40) / 100;
  assert.ok(Math.abs(roti.kcal - usda) / usda < 0.05);
});
