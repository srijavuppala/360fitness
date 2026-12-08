/**
 * USDA FoodData Central values behind the common foods list, so the numbers
 * can be checked and traced. Source: FNDDS 2021-2023 ("Survey" foods,
 * published 2024-10-31), looked up by FDC id. Values are per 100 g.
 *
 * Only composition per 100 g was checked. FNDDS portion weights (how many
 * grams "1 cup" or "1 medium" is) were not fetched yet, so each serving's
 * calories stay our estimate; tests compare protein, carbs and fat at the
 * weight those calories imply. Not in FNDDS: poha, rajma, khichdi, raita and
 * lassi. Used by tests only; the app doesn't ship it.
 */
export type UsdaReference = {
  fdcId: number;
  /** What the FNDDS food is, in short. */
  match: string;
  per100g: { kcal: number; proteinG: number; carbsG: number; fatG: number };
  /** Why a food doesn't follow USDA, when it doesn't. */
  kept?: string;
};

const ref = (
  fdcId: number,
  match: string,
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  kept?: string,
): UsdaReference => ({
  fdcId,
  match,
  per100g: { kcal, proteinG, carbsG, fatG },
  ...(kept ? { kept } : {}),
});

/** Keyed by food id in foods.ts. */
export const usdaReference: Record<string, UsdaReference> = {
  roti: ref(2707713, "chappatti or roti", 299, 7.85, 46.13, 9.2),
  dosa: ref(2708347, "plain dosa", 210, 5.7, 37.04, 4.05),
  "masala-dosa": ref(2709129, "dosa with filling", 184, 5.46, 30.8, 4.27),
  idli: ref(2708346, "idli", 128, 6.36, 24.98, 0.35),
  paratha: ref(2707715, "paratha", 326, 6.36, 45.35, 13.2),
  "chicken-curry": ref(2706437, "chicken curry", 107, 6.48, 6.54, 6.48),
  sabzi: ref(2710067, "vegetable curry", 86, 1.6, 8.81, 5.27),
  biryani: ref(2706538, "biryani with chicken", 104, 7.15, 13.55, 2.38),
  samosa: ref(2708730, "samosa", 310, 5.14, 33.16, 17.47),
  dal: ref(2707427, "dal", 145, 8.6, 19.17, 4.31),
  sambar: ref(2707430, "sambar", 86, 4.33, 11.77, 2.71),
  upma: ref(2709128, "upma", 87, 1.98, 13.81, 2.64),
  "palak-paneer": ref(2709631, "palak paneer", 101, 5.42, 4.28, 7.02),
  paneer: ref(
    2705740,
    "paneer",
    299,
    15.86,
    22.46,
    15.52,
    "USDA's entry lists 22 g carbs per 100 g, which doesn't fit a fresh cheese, so our values stay until a dietitian checks them.",
  ),
};
