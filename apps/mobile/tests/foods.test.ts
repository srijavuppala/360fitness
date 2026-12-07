import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  foodById,
  foodCategories,
  foods,
  portionLabel,
  scaleFood,
  searchFoods,
  suggestionsFor,
} from "../src/lib/foods";
import { mealTypes } from "../src/lib/nutrition";

describe("common foods list", () => {
  it("has unique, server-safe ids and sensible numbers", () => {
    const ids = new Set<string>();
    for (const f of foods) {
      assert.match(f.id, /^[a-z0-9-]{1,40}$/, f.id);
      assert.ok(!ids.has(f.id), `duplicate ${f.id}`);
      ids.add(f.id);
      assert.ok(
        foodCategories.some((c) => c.key === f.category),
        f.id,
      );
      assert.ok(f.serving.trim(), `${f.id} needs a serving`);
      assert.ok(
        Number.isInteger(f.kcal) && f.kcal >= 0 && f.kcal <= 1500,
        f.id,
      );
      // Calories from macros (4/4/9) should be close to the listed calories.
      const fromMacros = 4 * f.proteinG + 4 * f.carbsG + 9 * f.fatG;
      assert.ok(
        Math.abs(fromMacros - f.kcal) <= Math.max(25, f.kcal * 0.2),
        `${f.id}: ${f.kcal} kcal vs ${Math.round(fromMacros)} from macros`,
      );
    }
    for (const c of foodCategories)
      assert.ok(
        foods.some((f) => f.category === c.key),
        `${c.key} is empty`,
      );
  });

  it("finds foods by name, other names and partial words", () => {
    assert.equal(searchFoods("roti")[0].id, "roti");
    assert.equal(searchFoods("chapati")[0].id, "roti");
    assert.equal(searchFoods("Dahi")[0].id, "curd");
    assert.equal(searchFoods("  OAT ")[0].id, "oatmeal");
    assert.ok(
      searchFoods("dosa")
        .map((f) => f.id)
        .includes("masala-dosa"),
    );
    assert.equal(searchFoods("dosa")[0].id, "dosa");
    assert.deepEqual(searchFoods("zzzz"), []);
  });

  it("filters by category, with or without a search", () => {
    const fruit = searchFoods("", "fruit");
    assert.ok(fruit.length > 3);
    assert.ok(fruit.every((f) => f.category === "fruit"));
    assert.deepEqual(
      searchFoods("rice", "indian").map((f) => f.id),
      ["rice-white"],
    );
    assert.equal(searchFoods("").length, foods.length);
  });

  it("scales a portion and writes it the way people say it", () => {
    const roti = foodById("roti")!;
    assert.deepEqual(scaleFood(roti, 2), {
      name: "Roti",
      kcal: 240,
      proteinG: 6,
      carbsG: 36,
      fatG: 7.4,
    });
    assert.equal(scaleFood(roti, 0.5).kcal, 60);
    assert.equal(scaleFood(foodById("dal")!, 1.5).kcal, 330);
    assert.equal(portionLabel(0.5), "½");
    assert.equal(portionLabel(1), "1");
    assert.equal(portionLabel(1.5), "1½");
    assert.equal(portionLabel(2), "2");
    assert.equal(portionLabel(0.75), "0.75");
    assert.equal(foodById("nope"), undefined);
    assert.equal(foodById(null), undefined);
  });

  it("suggests a few real foods for every meal", () => {
    for (const m of mealTypes) {
      const picks = suggestionsFor(m.key);
      assert.equal(picks.length, 6, m.key);
    }
    assert.equal(suggestionsFor("dinner")[0].id, "roti");
  });
});
