import type { MealType } from "./nutrition";
import type { Direction } from "./targets";

/**
 * Common foods with typical calories, so a patient can log a meal by tapping
 * instead of knowing the number. Like the workout library, the list ships
 * inside the app; the server only stores what each person ate.
 *
 * The values are typical estimates for one ordinary serving, rounded. Recipes
 * and brands vary. Foods matched to USDA FoodData Central are listed in
 * usdaReference.ts, and tests keep their protein, carbs and fat in line with
 * USDA's. The rest still need checking (or a dietitian's list) before real
 * patients rely on them.
 */

export type FoodCategory =
  | "indian"
  | "breakfast"
  | "mains"
  | "protein"
  | "fruit"
  | "veg"
  | "snacks"
  | "drinks";

export const foodCategories: { key: FoodCategory; label: string }[] = [
  { key: "indian", label: "Indian" },
  { key: "breakfast", label: "Breakfast" },
  { key: "mains", label: "Meals" },
  { key: "protein", label: "Protein" },
  { key: "fruit", label: "Fruit" },
  { key: "veg", label: "Veggies" },
  { key: "snacks", label: "Snacks" },
  { key: "drinks", label: "Drinks" },
];

export type Food = {
  /** Stable id saved with each meal, so an edit can rescale it later. */
  id: string;
  name: string;
  /** Other names people search for, like "chapati" for roti. */
  aliases?: string[];
  category: FoodCategory;
  /** What one portion means, in plain words. */
  serving: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

const f = (
  id: string,
  name: string,
  category: FoodCategory,
  serving: string,
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  extra: { aliases?: string[] } = {},
): Food => ({
  id,
  name,
  category,
  serving,
  kcal,
  proteinG,
  carbsG,
  fatG,
  ...extra,
});

export const foods: Food[] = [
  // Indian staples
  f("roti", "Roti", "indian", "1 medium (40 g)", 120, 3, 18, 3.7, {
    aliases: ["chapati", "phulka", "fulka"],
  }),
  f("rice-white", "White rice", "indian", "1 cup cooked", 205, 4.3, 45, 0.4, {
    aliases: ["chawal", "steamed rice", "plain rice"],
  }),
  f("dal", "Dal", "indian", "1 cup", 220, 12, 30, 6, {
    aliases: [
      "daal",
      "dhal",
      "lentil curry",
      "toor dal",
      "moong dal",
      "dal tadka",
    ],
  }),
  f("sambar", "Sambar", "indian", "1 cup", 140, 6, 20, 4),
  f("idli", "Idli", "indian", "1 piece", 58, 2, 12, 0.2, { aliases: ["idly"] }),
  f("dosa", "Plain dosa", "indian", "1 medium", 135, 3.7, 24, 2.6, {
    aliases: ["dosai"],
  }),
  f("masala-dosa", "Masala dosa", "indian", "1 dosa", 330, 10, 55, 7.7),
  f("poha", "Poha", "indian", "1 cup", 250, 5, 45, 6, { aliases: ["aval"] }),
  f("upma", "Upma", "indian", "1 cup", 250, 6, 38, 8, { aliases: ["uppittu"] }),
  f("paratha", "Plain paratha", "indian", "1 medium", 230, 5, 30, 10),
  f("aloo-paratha", "Aloo paratha", "indian", "1 medium", 300, 6, 40, 13),
  f("paneer", "Paneer", "indian", "100 g", 265, 18, 1.2, 21, {
    aliases: ["cottage cheese"],
  }),
  f("palak-paneer", "Palak paneer", "indian", "1 cup", 300, 16, 13, 21, {
    aliases: ["saag paneer"],
  }),
  f("chana-masala", "Chana masala", "indian", "1 cup", 270, 12, 38, 8, {
    aliases: ["chole", "chickpea curry"],
  }),
  f("rajma", "Rajma", "indian", "1 cup", 240, 12, 35, 6, {
    aliases: ["kidney bean curry"],
  }),
  f("chicken-curry", "Chicken curry", "indian", "1 cup", 300, 18, 18, 18),
  f("biryani", "Chicken biryani", "indian", "1 cup", 330, 23, 43, 7.6),
  f("khichdi", "Khichdi", "indian", "1 cup", 220, 8, 35, 5, {
    aliases: ["kichdi"],
  }),
  f("sabzi", "Vegetable sabzi", "indian", "1 cup", 150, 4, 15, 9, {
    aliases: ["sabji", "subzi", "mixed veg curry"],
  }),
  f("curd", "Curd", "indian", "1 cup", 150, 8.5, 11, 8, {
    aliases: ["dahi", "plain yogurt"],
  }),
  f("raita", "Raita", "indian", "½ cup", 70, 3, 5, 4),
  f("samosa", "Samosa", "indian", "1 medium", 260, 4, 30, 14),
  f("chai", "Chai with milk and sugar", "indian", "1 cup", 100, 3, 14, 3, {
    aliases: ["tea", "masala chai"],
  }),
  f("lassi", "Sweet lassi", "indian", "1 glass", 200, 7, 30, 6),

  // Breakfast
  f("oatmeal", "Oatmeal", "breakfast", "1 cup cooked", 166, 6, 28, 3.6, {
    aliases: ["oats", "porridge"],
  }),
  f("egg-boiled", "Boiled egg", "breakfast", "1 large egg", 78, 6.3, 0.6, 5.3, {
    aliases: ["egg", "hard boiled egg"],
  }),
  f("eggs-scrambled", "Scrambled eggs", "breakfast", "2 eggs", 180, 12, 2, 14, {
    aliases: ["eggs", "omelette", "omelet"],
  }),
  f("toast", "Whole wheat toast", "breakfast", "1 slice", 80, 4, 14, 1, {
    aliases: ["bread"],
  }),
  f(
    "toast-pb",
    "Toast with peanut butter",
    "breakfast",
    "1 slice + 1 tbsp",
    175,
    7,
    17,
    9,
  ),
  f(
    "greek-yogurt",
    "Greek yogurt, plain",
    "breakfast",
    "1 cup (170 g)",
    100,
    17,
    6,
    0.7,
    { aliases: ["yoghurt"] },
  ),
  f(
    "cereal-milk",
    "Cereal with milk",
    "breakfast",
    "1 cup + ½ cup milk",
    200,
    7,
    35,
    3,
  ),
  f("pancakes", "Pancakes", "breakfast", "2 small, no syrup", 175, 5, 22, 7),
  f(
    "bagel-cc",
    "Bagel with cream cheese",
    "breakfast",
    "1 bagel + 2 tbsp",
    350,
    11,
    50,
    11,
  ),

  // Everyday meals
  f("rice-brown", "Brown rice", "mains", "1 cup cooked", 220, 5, 46, 1.8),
  f("pasta", "Pasta", "mains", "1 cup cooked", 220, 8, 43, 1.3, {
    aliases: ["spaghetti", "noodles"],
  }),
  f("quinoa", "Quinoa", "mains", "1 cup cooked", 222, 8, 39, 3.6),
  f(
    "turkey-sandwich",
    "Turkey sandwich",
    "mains",
    "1 sandwich",
    320,
    22,
    34,
    10,
    { aliases: ["sandwich"] },
  ),
  f(
    "chicken-salad",
    "Grilled chicken salad",
    "mains",
    "1 bowl",
    350,
    30,
    15,
    18,
    { aliases: ["salad"] },
  ),
  f("pizza", "Cheese pizza", "mains", "1 slice", 285, 12, 36, 10),
  f("burger", "Burger", "mains", "1 burger", 450, 25, 35, 22, {
    aliases: ["hamburger", "cheeseburger"],
  }),
  f("burrito", "Chicken burrito", "mains", "1 burrito", 550, 30, 65, 18),
  f("potato-baked", "Baked potato", "mains", "1 medium", 160, 4.3, 37, 0.2, {
    aliases: ["potato", "aloo"],
  }),

  // Protein
  f(
    "chicken-breast",
    "Chicken breast",
    "protein",
    "100 g cooked",
    165,
    31,
    0,
    3.6,
    { aliases: ["grilled chicken", "chicken"] },
  ),
  f("salmon", "Salmon", "protein", "100 g cooked", 200, 22, 0, 12, {
    aliases: ["fish"],
  }),
  f("tofu", "Tofu", "protein", "100 g", 120, 13, 3, 7),
  f("lentils", "Lentils", "protein", "1 cup cooked", 230, 18, 40, 0.8),
  f("black-beans", "Black beans", "protein", "1 cup cooked", 227, 15, 41, 0.9, {
    aliases: ["beans"],
  }),
  f(
    "protein-shake",
    "Protein shake",
    "protein",
    "1 scoop with water",
    120,
    24,
    3,
    1.5,
    { aliases: ["whey"] },
  ),

  // Fruit
  f("banana", "Banana", "fruit", "1 medium", 105, 1.3, 27, 0.4),
  f("apple", "Apple", "fruit", "1 medium", 95, 0.5, 25, 0.3),
  f("orange", "Orange", "fruit", "1 medium", 62, 1.2, 15, 0.2),
  f("mango", "Mango", "fruit", "1 cup sliced", 99, 1.4, 25, 0.6, {
    aliases: ["aam"],
  }),
  f("grapes", "Grapes", "fruit", "1 cup", 104, 1.1, 27, 0.2),
  f("strawberries", "Strawberries", "fruit", "1 cup", 49, 1, 12, 0.5, {
    aliases: ["berries"],
  }),

  // Veggies
  f("broccoli", "Steamed broccoli", "veg", "1 cup", 55, 3.7, 11, 0.6),
  f(
    "green-salad",
    "Green salad with dressing",
    "veg",
    "2 cups + 1 tbsp",
    100,
    2,
    8,
    7,
  ),
  f("carrots", "Carrot sticks", "veg", "1 cup", 50, 1.1, 12, 0.3),

  // Snacks
  f("almonds", "Almonds", "snacks", "¼ cup (28 g)", 164, 6, 6, 14, {
    aliases: ["nuts", "badam"],
  }),
  f("peanut-butter", "Peanut butter", "snacks", "2 tbsp", 190, 7, 7, 16),
  f("hummus", "Hummus", "snacks", "2 tbsp", 70, 2, 4, 5),
  f("protein-bar", "Protein bar", "snacks", "1 bar", 200, 20, 22, 7),
  f("popcorn", "Popcorn, air-popped", "snacks", "3 cups", 93, 3, 19, 1),
  f(
    "dark-chocolate",
    "Dark chocolate",
    "snacks",
    "1 oz (28 g)",
    170,
    2.2,
    13,
    12,
    { aliases: ["chocolate"] },
  ),
  f("chips", "Potato chips", "snacks", "1 oz (28 g)", 152, 2, 15, 10, {
    aliases: ["crisps"],
  }),

  // Drinks
  f("milk", "Milk, 2%", "drinks", "1 cup", 122, 8, 12, 4.8),
  f("latte", "Latte", "drinks", "12 oz, 2% milk", 150, 10, 15, 6, {
    aliases: ["coffee with milk"],
  }),
  f("coffee", "Black coffee", "drinks", "1 cup", 2, 0.3, 0, 0),
  f("orange-juice", "Orange juice", "drinks", "1 cup", 112, 1.7, 26, 0.5, {
    aliases: ["juice"],
  }),
  f("soda", "Soda", "drinks", "1 can (12 oz)", 140, 0, 39, 0, {
    aliases: ["coke", "soft drink", "pop"],
  }),
];

const byId = new Map(foods.map((food) => [food.id, food]));

export const foodById = (id: string | null | undefined): Food | undefined =>
  id ? byId.get(id) : undefined;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** How well a food matches a typed search; 0 means it doesn't. */
function score(food: Food, q: string): number {
  const names = [food.name, ...(food.aliases ?? [])].map(normalize);
  let best = 0;
  names.forEach((name, i) => {
    const alias = i > 0;
    let s = 0;
    if (name === q) s = 100;
    else if (name.startsWith(q)) s = 80;
    else if (name.split(" ").some((w) => w.startsWith(q))) s = 60;
    // Inside a word only for longer searches, so "tea" doesn't find
    // "steamed" but "berries" still finds "strawberries".
    else if (q.length >= 5 && name.includes(q)) s = 40;
    if (s && alias) s -= 5;
    best = Math.max(best, s);
  });
  if (best || q.length < 4) return best;
  // Close spellings still count, so "chapathi", "panner" and "biriyani" work.
  const allowed = q.length >= 7 ? 2 : 1;
  // A whole word spelled close beats the start of a longer word.
  let near = 0;
  for (const name of names)
    for (const word of [name, ...name.split(" ")]) {
      if (distance(word, q) <= allowed) return 25;
      if (
        q.length >= 6 &&
        word.length > q.length &&
        distance(word.slice(0, q.length), q) <= 1
      )
        near = 20;
    }
  return near;
}

/** Edit distance between two short strings (letters added, removed or swapped). */
export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = row;
  }
  return prev[b.length];
}

/**
 * Foods matching what the person typed, best match first, optionally within
 * one category. An empty search lists the category (or everything).
 */
export function searchFoods(
  query: string,
  category?: FoodCategory | null,
): Food[] {
  const q = normalize(query);
  const pool = category
    ? foods.filter((food) => food.category === category)
    : foods;
  // Only symbols typed: nothing matches, so the "type it yourself" choice shows.
  if (!q) return query.trim() ? [] : pool;
  const scored = pool
    .map((food, i) => ({ food, i, s: score(food, q) }))
    .filter((r) => r.s > 0);
  // Close spellings are a fallback: when a food really matches, near misses
  // (like "chicken breast" for "bread") only get in the way.
  const real = scored.some((r) => r.s >= 40);
  return scored
    .filter((r) => !real || r.s >= 40)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((r) => r.food);
}

/** Portion choices shown as chips; 1 is one serving as described. */
export const portions = [0.5, 1, 1.5, 2] as const;

/** Writes a portion the way people say it: ½, 1, 1½, 2, or 0.75. */
export function portionLabel(servings: number): string {
  const whole = Math.floor(servings);
  const rest = Math.round((servings - whole) * 100) / 100;
  if (rest === 0) return String(whole);
  if (rest === 0.5) return whole ? `${whole}½` : "½";
  return String(Math.round(servings * 100) / 100);
}

const grams = (n: number) => Math.round(n * 10) / 10;

/** The calories and macros for a number of portions of a food. */
export function scaleFood(food: Food, servings: number) {
  return {
    name: food.name,
    kcal: Math.round(food.kcal * servings),
    proteinG: grams(food.proteinG * servings),
    carbsG: grams(food.carbsG * servings),
    fatG: grams(food.fatG * servings),
  };
}

const picks: Record<MealType, string[]> = {
  breakfast: [
    "oatmeal",
    "eggs-scrambled",
    "idli",
    "greek-yogurt",
    "poha",
    "banana",
  ],
  lunch: [
    "roti",
    "dal",
    "rice-white",
    "turkey-sandwich",
    "chicken-salad",
    "sabzi",
  ],
  dinner: [
    "roti",
    "dal",
    "chicken-breast",
    "rice-white",
    "palak-paneer",
    "broccoli",
  ],
  snack: ["apple", "almonds", "greek-yogurt", "chai", "protein-bar", "banana"],
};

/** A few common foods for a meal, for people who haven't logged anything yet. */
export function suggestionsFor(mealType: MealType): Food[] {
  return picks[mealType]
    .map((id) => byId.get(id))
    .filter((food): food is Food => !!food);
}

/** Food groups that suit each meal, for goal picks beyond the popular few. */
const mealGroups: Record<MealType, FoodCategory[]> = {
  breakfast: ["breakfast", "fruit", "protein", "drinks"],
  lunch: ["indian", "mains", "protein", "veg"],
  dinner: ["indian", "mains", "protein", "veg"],
  snack: ["snacks", "fruit", "drinks", "protein"],
};

export type GoalPick = { food: Food; why: string };

/**
 * Share of a food's calories that come from protein. A food needs at least
 * 5 g of protein to count, so black coffee isn't "high protein".
 */
const proteinShare = (food: Food) =>
  food.kcal > 0 && food.proteinG >= 5 ? (food.proteinG * 4) / food.kcal : 0;

/** A short reason a food suits the goal, shown under its name. */
export function pickReason(
  food: Food,
  direction: Direction,
  kcalLeft = Infinity,
): string {
  if (proteinShare(food) >= 0.3) return "High protein";
  if (food.kcal <= 100) return "Light";
  if (direction === "gain" && food.kcal >= 250) return "Energy rich";
  // Only say it fits when it really does, so the label never argues with
  // the "puts you over" line shown after picking it.
  return food.kcal <= kcalLeft ? "Fits what’s left" : "Lighter option";
}

/**
 * Up to six foods that suit this meal, the person's goal and the calories
 * left today. Losing weight favours protein and lighter foods; gaining
 * favours more energy; keeping weight favours the usual picks. When little
 * or nothing is left, only light foods are offered.
 */
/** Drinks that sit in other groups, like chai under Indian. */
const sweetDrinks = new Set(["chai", "lassi"]);
/** Handy between meals, but not a lunch or dinner. */
const snackOnly = new Set(["protein-shake", "protein-bar"]);

export function goalPicks(
  mealType: MealType,
  direction: Direction,
  kcalLeft: number,
  count = 6,
): GoalPick[] {
  const popular = new Set(picks[mealType]);
  const groups = new Set(mealGroups[mealType]);
  const room = Math.max(kcalLeft, 120);
  return foods
    .map((food, i) => {
      if (!popular.has(food.id) && !groups.has(food.category)) return null;
      if (
        (mealType === "lunch" || mealType === "dinner") &&
        snackOnly.has(food.id)
      )
        return null;
      if (direction !== "gain" && food.kcal > room) return null;
      // Sweet or empty drinks aren't a good pick when losing weight.
      if (
        direction === "lose" &&
        (food.category === "drinks" || sweetDrinks.has(food.id)) &&
        proteinShare(food) < 0.25
      )
        return null;
      let score = popular.has(food.id) ? 3 : 0;
      if (direction === "lose")
        score += proteinShare(food) * 10 - food.kcal / 150;
      else if (direction === "gain")
        score += food.kcal / 150 + proteinShare(food) * 4;
      else score += proteinShare(food) * 3;
      return { food, i, score };
    })
    .filter((r): r is { food: Food; i: number; score: number } => !!r)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, count)
    .map(({ food }) => ({ food, why: pickReason(food, direction, kcalLeft) }));
}
