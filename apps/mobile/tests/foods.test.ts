import assert from "node:assert/strict";
import { describe, it, test } from "node:test";
import {
  distance,
  foodById,
  foodCategories,
  foods,
  goalPicks,
  pickReason,
  portionLabel,
  scaleFood,
  searchFoods,
  suggestionsFor,
} from "../src/features/nutrition/logic/foods";
import { mealTypes } from "../src/features/nutrition/logic/nutrition";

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

  it("doesn't pad results with unrelated near misses", () => {
    const ids = (q: string) => searchFoods(q).map((f) => f.id);
    // A real match hides close spellings of other foods.
    assert.deepEqual(ids("tea"), ["chai"]);
    assert.ok(!ids("bread").includes("chicken-breast"));
    assert.ok(!ids("chole").includes("toast"));
    // Foods that aren't on the list find nothing, so typing it shows.
    assert.deepEqual(ids("beer"), []);
    assert.deepEqual(ids("steak"), []);
    assert.deepEqual(ids("@#$"), []);
    // Typos still work.
    assert.equal(ids("chiken")[0].startsWith("chicken"), true);
    assert.equal(ids("bananna")[0], "banana");
    assert.equal(ids("protien")[0], "protein-shake");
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

test("close spellings still find the food", () => {
  const first = (q: string) => searchFoods(q)[0]?.id;
  assert.equal(first("chapathi"), "roti");
  assert.equal(first("panner"), "paneer");
  assert.equal(first("biriyani"), "biryani");
  assert.equal(first("chiken curry"), "chicken-curry");
  // Short words must match properly, so "dal" doesn't pull in odd foods.
  assert.equal(searchFoods("zzz").length, 0);
  assert.equal(distance("roti", "roti"), 0);
  assert.equal(distance("panner", "paneer"), 1);
});

test("goal picks suit the meal, the goal and what's left", () => {
  const lose = goalPicks("dinner", "lose", 600);
  assert.ok(lose.length >= 4 && lose.length <= 6);
  assert.ok(lose.every((p) => p.food.kcal <= 600));
  assert.ok(lose.every((p) => p.why.length > 0));
  // Losing weight puts protein-rich foods first.
  const share = (f: { proteinG: number; kcal: number }) =>
    (f.proteinG * 4) / f.kcal;
  assert.ok(share(lose[0].food) >= 0.3);
  assert.equal(lose[0].why, "High protein");
  // Only foods with real protein are called high protein.
  for (const mealType of mealTypes.map((t) => t.key))
    for (const p of goalPicks(mealType, "maintain", 2000, 50))
      if (p.why === "High protein") assert.ok(p.food.proteinG >= 5, p.food.id);

  // Sweet drinks aren't offered when losing weight, wherever they're filed.
  const snackLose = goalPicks("snack", "lose", 1500, 50).map((p) => p.food.id);
  for (const id of ["chai", "lassi", "soda", "orange-juice"])
    assert.ok(!snackLose.includes(id), id);
  assert.ok(
    goalPicks("snack", "maintain", 1500, 50).some((p) => p.food.id === "chai"),
  );

  // Shakes and bars are offered as snacks, not as dinner.
  assert.ok(lose.every((p) => !p.food.id.startsWith("protein-")));
  assert.ok(
    goalPicks("snack", "lose", 1500, 50).some(
      (p) => p.food.id === "protein-shake",
    ),
  );

  // Gaining favours more energy than losing does.
  const gain = goalPicks("dinner", "gain", 600);
  const avg = (list: typeof lose) =>
    list.reduce((s, p) => s + p.food.kcal, 0) / list.length;
  assert.ok(avg(gain) > avg(lose));

  // With nothing left, only light foods are offered.
  const none = goalPicks("snack", "maintain", -50);
  assert.ok(none.length > 0);
  assert.ok(none.every((p) => p.food.kcal <= 120));

  // Breakfast picks are breakfast-like, never a curry.
  const breakfast = goalPicks("breakfast", "maintain", 2000);
  assert.ok(
    breakfast.every(
      (p) =>
        p.food.category !== "indian" ||
        p.food.id === "idli" ||
        p.food.id === "poha",
    ),
  );
});

test("a pick only says it fits when it really fits what's left", () => {
  const banana = foodById("banana")!;
  assert.equal(pickReason(banana, "maintain", 500), "Fits what’s left");
  assert.notEqual(pickReason(banana, "maintain", 86), "Fits what’s left");
  for (const left of [0, 50, 86, 300, 900])
    for (const p of goalPicks("snack", "lose", left))
      if (p.why === "Fits what’s left") assert.ok(p.food.kcal <= left);
});
