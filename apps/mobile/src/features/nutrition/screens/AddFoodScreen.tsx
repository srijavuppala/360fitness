import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { FoodPicker, PortionChips } from "../components/FoodPicker";
import {
  Body,
  Button,
  Chip,
  Field,
  Icon,
  Notice,
  Sheet,
} from "../../../shared/ui/components";
import { api } from "../../../api/client";
import { firstOf } from "../../../api/pagination";
import { dayLabel, today } from "../../../shared/lib/dates";
import {
  foodById,
  foodCategories,
  goalPicks,
  portionLabel,
  scaleFood,
  searchFoods,
  type Food,
  type FoodCategory,
} from "../logic/foods";
import { ApiError } from "../../../api/http";
import {
  defaultMealType,
  leftText,
  mealBudget,
  mealPhrase,
  mealTypeLabel,
  mealTypes,
  num,
  parseGrams,
  parseWhole,
  type MealType,
} from "../logic/nutrition";
import { planLine } from "../logic/targets";
import type { RecentFood } from "../../../api/types";
import { useLoader } from "../../../shared/hooks/useLoader";
import { colors as c } from "../../../shared/ui/theme";

const portionName = (name: string, servings: number) =>
  servings === 1 ? name : `${name} ×${portionLabel(servings)}`;

/** Foods shown at once before "Show more". */
const FOOD_PAGE = 12;

export default function AddFood() {
  const params = useLocalSearchParams<{
    date?: string;
    mealType?: string;
    mealId?: string;
  }>();
  const mealId = params.mealId || null;
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : today();
  const initialType = mealTypes.some((m) => m.key === params.mealType)
    ? (params.mealType as MealType)
    : defaultMealType();
  const [mealType, setMealType] = useState<MealType>(initialType);

  // Picking from the common foods list.
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [servings, setServings] = useState(1);

  // Typing a food that isn't on the list (or editing one that was typed).
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<{ id: string; text: string } | null>(null);
  const recent = useLoader(() => api.meals.recent());
  const day = useLoader(() => api.summary.forDay(date), date);
  const [loaded, setLoaded] = useState(!mealId);
  /** Calories of the meal being edited, which are already counted today. */
  const [editKcal, setEditKcal] = useState(0);

  const goals = day.data?.goals ?? null;
  const direction = goals?.plan?.direction ?? "maintain";
  const kcalLeft = day.data
    ? day.data.goals.kcal - day.data.eaten.kcal + editKcal
    : null;
  const goalText = planLine(goals?.plan);
  const when = date === today() ? "today" : "that day";

  // Editing: open the saved meal. A meal picked from the list gets its
  // portion chips back; a typed one gets the typed form.
  useEffect(() => {
    if (!mealId) return;
    api.meals
      .onDay(date)
      .then((meals) => {
        const m = meals.find((x) => x.id === mealId);
        if (!m) {
          setFormError("That meal was not found. It may have been removed.");
          return;
        }
        setMealType(m.mealType);
        setEditKcal(m.kcal);
        const food = foodById(m.foodId);
        if (food) {
          setPicked(food);
          setServings(m.servings ?? 1);
        } else setTyping(true);
        setName(m.name);
        setKcal(String(m.kcal));
        setProtein(m.proteinG != null ? String(m.proteinG) : "");
        setCarbs(m.carbsG != null ? String(m.carbsG) : "");
        setFat(m.fatG != null ? String(m.fatG) : "");
        setLoaded(true);
      })
      .catch((e) =>
        setFormError(e instanceof ApiError ? e.message : "Couldn't open it."),
      );
  }, [mealId, date]);

  const { results, heading, reasons } = useMemo(() => {
    const picksFor = () => {
      const list = goalPicks(mealType, direction, kcalLeft ?? 2000);
      return {
        results: list.map((p) => p.food),
        reasons: Object.fromEntries(list.map((p) => [p.food.id, p.why])),
      };
    };
    const q = query.trim();
    if (!q && !category)
      return {
        ...picksFor(),
        heading: goals?.plan
          ? `Good for your goal ${mealPhrase(mealType)}`
          : mealType === "snack"
            ? "Popular snacks"
            : `Popular for ${mealTypeLabel(mealType).toLowerCase()}`,
      };
    const found = searchFoods(query, category);
    const label = foodCategories.find((x) => x.key === category)?.label;
    if (q && !found.length && !category)
      return {
        ...picksFor(),
        heading: `No match for “${q}”. Try one of these`,
      };
    return {
      results: found,
      reasons: {} as Record<string, string>,
      heading: q
        ? `${found.length ? `Suggestions for “${q}”` : "No matches"}${label ? ` in ${label}` : ""}`
        : `${label} foods`,
    };
  }, [query, category, mealType, direction, kcalLeft, goals?.plan]);

  // Long result lists show a page at a time; a new search starts over.
  const searchKey = `${query.trim()}|${category ?? ""}`;
  const [more, setMore] = useState({ key: "", count: FOOD_PAGE });
  const count = more.key === searchKey ? more.count : FOOD_PAGE;
  const { shown, remaining } = firstOf(results, count);
  const showMore = () => setMore({ key: searchKey, count: count + FOOD_PAGE });

  const pick = (food: Food | null) => {
    setPicked(food);
    setServings(1);
    if (food) setTyping(false);
  };

  const typeInstead = (text: string) => {
    setPicked(null);
    setTyping(true);
    if (text) setName(text);
  };

  /** Switches an edit to typed numbers, starting from the chosen portion. */
  const editNumbers = (food: Food) => {
    const m = scaleFood(food, servings);
    setName(portionName(food.name, servings));
    setKcal(String(m.kcal));
    setProtein(String(m.proteinG));
    setCarbs(String(m.carbsG));
    setFat(String(m.fatG));
    typeInstead("");
  };

  const addAgain = async (r: RecentFood) => {
    if (busy) return;
    setBusy(true);
    setFormError(null);
    try {
      await api.meals.add({
        date,
        mealType,
        name: r.name,
        kcal: r.kcal,
        proteinG: r.proteinG,
        carbsG: r.carbsG,
        fatG: r.fatG,
        foodId: r.foodId ?? null,
        servings: r.servings ?? null,
      });
      router.back();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't add it.");
      setBusy(false);
    }
  };

  /** Adds or saves the food picked from the list, at the chosen portion. */
  const savePicked = async (food: Food) => {
    setBusy(true);
    setFormError(null);
    const meal = {
      date,
      mealType,
      ...scaleFood(food, servings),
      foodId: food.id,
      servings,
    };
    try {
      if (mealId) {
        await api.meals.update(mealId, meal);
        router.back();
        return;
      }
      const saved = await api.meals.add(meal);
      // Stay open so the next part of the meal is one tap away.
      const left =
        kcalLeft === null ? "" : ` ${leftText(kcalLeft - saved.kcal, when)}.`;
      setAdded({
        id: saved.id,
        text: `Added ${portionName(food.name, servings)} to ${mealTypeLabel(mealType)} · ${num(saved.kcal)} kcal.${left}`,
      });
      setPicked(null);
      setServings(1);
      recent.reload();
      day.reload();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't save it.");
    } finally {
      setBusy(false);
    }
  };

  const saveTyped = async () => {
    const calories = parseWhole(kcal);
    const grams = {
      proteinG: parseGrams(protein),
      carbsG: parseGrams(carbs),
      fatG: parseGrams(fat),
    };
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Add what you ate";
    if (calories === null) next.kcal = "Add calories as a number";
    else if (calories > 5000) next.kcal = "One meal can be up to 5,000 kcal";
    for (const [key, value] of Object.entries(grams))
      if (value === "invalid") next[key] = "Use grams, like 12";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setFormError(null);
    const meal = {
      date,
      mealType,
      name: name.trim(),
      kcal: calories as number,
      proteinG: grams.proteinG as number | null,
      carbsG: grams.carbsG as number | null,
      fatG: grams.fatG as number | null,
      // Typed numbers no longer follow a listed portion.
      foodId: null,
      servings: null,
    };
    try {
      if (mealId) await api.meals.update(mealId, meal);
      else await api.meals.add(meal);
      router.back();
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : "Couldn't save it.");
      setBusy(false);
    }
  };

  const undo = async () => {
    if (!added) return;
    try {
      await api.meals.remove(added.id);
      setAdded(null);
      recent.reload();
      day.reload();
    } catch {
      setFormError("Couldn't undo it. Remove it from your meals list.");
    }
  };

  const close = () =>
    router.canGoBack() ? router.back() : router.replace("/");

  // The "Added" note sits just above the button, so it shows wherever the
  // list is scrolled to.
  const addedNote = added ? (
    <View style={s.added} accessibilityLiveRegion="polite">
      <Icon name="checkmark-circle" size={18} color={c.primary} />
      <Text style={s.addedText}>{added.text} Add more, or tap Done.</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Undo the last food added"
        hitSlop={8}
        onPress={undo}
      >
        <Text style={s.undo}>Undo</Text>
      </Pressable>
    </View>
  ) : null;

  const button = picked ? (
    <Button
      label={
        mealId
          ? "Save changes"
          : `Add ${portionName(picked.name, servings)} · ${num(scaleFood(picked, servings).kcal)} kcal`
      }
      onPress={() => void savePicked(picked)}
      busy={busy || !loaded}
    />
  ) : typing ? (
    <Button
      label={mealId ? "Save changes" : "Add to diary"}
      onPress={saveTyped}
      busy={busy || !loaded}
    />
  ) : (
    <Button
      label="Done"
      kind={added ? "primary" : "secondary"}
      onPress={close}
    />
  );
  const footer = (
    <>
      {addedNote}
      {button}
    </>
  );

  const editingListed = !!mealId && !!picked;

  return (
    <Sheet title={mealId ? "Edit meal" : "Add food"} footer={footer}>
      <Body muted>{dayLabel(date)}</Body>
      {goals && kcalLeft !== null ? (
        <View style={s.goal} accessibilityLiveRegion="polite">
          {/* Same number the Meals tab shows: the food being edited still
              counts until it is saved. */}
          <Text
            style={[s.goalMain, kcalLeft - editKcal < 0 && { color: c.danger }]}
          >
            {leftText(kcalLeft - editKcal, when)}
          </Text>
          <Text style={s.goalSub}>
            {mealTypeLabel(mealType)}: about{" "}
            {mealBudget(goals.kcal, mealType).toLocaleString("en-US")} kcal of
            your {goals.kcal.toLocaleString("en-US")} kcal goal
            {goalText ? `. ${goalText}.` : "."}
          </Text>
        </View>
      ) : null}
      <View style={s.wrap}>
        {mealTypes.map((m) => (
          <Chip
            key={m.key}
            label={m.label}
            selected={mealType === m.key}
            onPress={() => setMealType(m.key)}
          />
        ))}
      </View>

      {editingListed ? (
        <View style={s.editCard}>
          <Text style={s.editName}>{picked.name}</Text>
          <PortionChips
            food={picked}
            servings={servings}
            onChange={setServings}
            kcalLeft={kcalLeft}
            when={when}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => editNumbers(picked)}
            hitSlop={8}
          >
            <Text style={s.link}>Change the numbers yourself</Text>
          </Pressable>
        </View>
      ) : null}

      {!mealId && recent.data && recent.data.length ? (
        <View style={{ gap: 8 }}>
          <Text style={s.heading}>Eat it again? Tap to add</Text>
          <View style={s.wrap}>
            {recent.data.slice(0, 6).map((r) => (
              <Chip
                key={`${r.name}-${r.kcal}`}
                label={`${portionName(r.name, r.servings ?? 1)} · ${r.kcal}`}
                accessibilityLabel={`Add ${r.name}, ${r.kcal} calories`}
                onPress={() => void addAgain(r)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {!mealId ? (
        <FoodPicker
          query={query}
          onQuery={setQuery}
          category={category}
          onCategory={setCategory}
          results={shown}
          remaining={remaining}
          onShowMore={showMore}
          heading={heading}
          picked={picked}
          servings={servings}
          onPick={pick}
          onServings={setServings}
          onTypeInstead={typeInstead}
          reasons={reasons}
          kcalLeft={kcalLeft}
          when={when}
          firstChip={goals?.plan ? "For your goal" : "Popular"}
        />
      ) : null}

      {!mealId && !typing && results.length ? (
        <Button
          label="Not on the list? Type it yourself"
          kind="ghost"
          icon="create-outline"
          onPress={() => typeInstead(query.trim())}
        />
      ) : null}

      {typing ? (
        <View style={{ gap: 12 }}>
          <Field
            label="What did you eat?"
            placeholder="e.g. Grilled chicken salad"
            value={name}
            onChangeText={setName}
            error={errors.name}
            hint="Tip: tap the mic on your keyboard to say it."
          />
          <Field
            label="Calories (kcal)"
            placeholder="450"
            value={kcal}
            onChangeText={setKcal}
            keyboardType="number-pad"
            error={errors.kcal}
          />
          <Text style={s.heading}>Optional</Text>
          <View style={s.row}>
            <Field
              label="Protein (g)"
              value={protein}
              onChangeText={setProtein}
              keyboardType="decimal-pad"
              error={errors.proteinG}
              style={{ flex: 1 }}
            />
            <Field
              label="Carbs (g)"
              value={carbs}
              onChangeText={setCarbs}
              keyboardType="decimal-pad"
              error={errors.carbsG}
              style={{ flex: 1 }}
            />
            <Field
              label="Fat (g)"
              value={fat}
              onChangeText={setFat}
              keyboardType="decimal-pad"
              error={errors.fatG}
              style={{ flex: 1 }}
            />
          </View>
          <Text style={s.hint}>Leave these blank if you don’t know them.</Text>
        </View>
      ) : null}

      {formError ? <Notice>{formError}</Notice> : null}
      {!typing ? (
        <Text style={s.hint}>
          Calories are typical values for one portion. Home recipes vary.
        </Text>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 10 },
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  hint: { fontSize: 12, color: c.muted },
  link: { fontSize: 14, fontWeight: "700", color: c.primary },
  added: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: c.sage,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  addedText: { flex: 1, fontSize: 14, color: c.text },
  undo: { fontSize: 14, fontWeight: "700", color: c.primary },
  editCard: {
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.primary,
    backgroundColor: c.surface,
  },
  editName: { fontSize: 17, fontWeight: "700", color: c.text },
  goal: {
    gap: 2,
    backgroundColor: c.surfaceAlt,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  goalMain: { fontSize: 16, fontWeight: "700", color: c.text },
  goalSub: { fontSize: 13, color: c.muted, lineHeight: 18 },
});
