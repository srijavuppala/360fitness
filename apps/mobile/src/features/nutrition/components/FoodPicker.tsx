import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  foodCategories,
  portionLabel,
  portions,
  scaleFood,
  type Food,
  type FoodCategory,
} from "../logic/foods";
import { afterText, num } from "../logic/nutrition";
import { colors as c } from "../../../shared/ui/theme";
import { Button, Chip, Field, Icon } from "../../../shared/ui/components";

const portionWords = (n: number) =>
  n === 0.5
    ? "half a portion"
    : n === 1
      ? "1 portion"
      : `${portionLabel(n)} portions`;

/** "240 kcal · P 6g · C 36g · F 7.4g" for a number of portions. */
export function portionSummary(food: Food, servings: number) {
  const m = scaleFood(food, servings);
  return `${num(m.kcal)} kcal · P ${m.proteinG}g · C ${m.carbsG}g · F ${m.fatG}g`;
}

/** Portion chips for one food: ½, 1, 1½, 2, plus the saved amount if it's another. */
export function PortionChips({
  food,
  servings,
  onChange,
  kcalLeft = null,
  when = "today",
}: {
  food: Food;
  servings: number;
  onChange(n: number): void;
  /** Calories left today before this food, to show what it does to the goal. */
  kcalLeft?: number | null;
  when?: string;
}) {
  const portionKcal = scaleFood(food, servings).kcal;
  const over = kcalLeft !== null && portionKcal > kcalLeft;
  const options = [...new Set<number>([...portions, servings])].sort(
    (a, b) => a - b,
  );
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.small}>How much? One portion is {food.serving}.</Text>
      <View style={s.wrap}>
        {options.map((n) => (
          <Chip
            key={n}
            label={portionLabel(n)}
            selected={servings === n}
            onPress={() => onChange(n)}
            accessibilityLabel={`${portionWords(n)} of ${food.name}`}
          />
        ))}
      </View>
      <Text style={s.total} accessibilityLiveRegion="polite">
        {portionSummary(food, servings)}
      </Text>
      {kcalLeft !== null ? (
        <Text style={[s.after, over && s.afterOver]}>
          {afterText(kcalLeft, portionKcal, when)}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Search box, category chips and a list of common foods. Tapping a food picks
 * it and shows its portion chips right under it.
 */
export function FoodPicker({
  query,
  onQuery,
  category,
  onCategory,
  results,
  remaining = 0,
  onShowMore,
  heading,
  picked,
  servings,
  onPick,
  onServings,
  onTypeInstead,
  reasons = {},
  kcalLeft = null,
  when = "today",
  firstChip = "Popular",
}: {
  query: string;
  onQuery(q: string): void;
  category: FoodCategory | null;
  onCategory(c: FoodCategory | null): void;
  results: Food[];
  /** How many more matches are hidden; shows a "Show more" button. */
  remaining?: number;
  onShowMore?(): void;
  heading: string;
  picked: Food | null;
  servings: number;
  onPick(food: Food | null): void;
  onServings(n: number): void;
  onTypeInstead(name: string): void;
  /** A short reason each food suits the goal, keyed by food id. */
  reasons?: Record<string, string>;
  kcalLeft?: number | null;
  when?: string;
  /** Label of the first chip, which shows the starting list. */
  firstChip?: string;
}) {
  // A wide window means a mouse, and a sideways-scrolling row is hard to
  // reach with one, so the chips wrap onto more lines there instead.
  const wide = useWindowDimensions().width >= 600;
  const chips = (
    <>
      <Chip
        label={firstChip}
        selected={category === null}
        onPress={() => onCategory(null)}
        accessibilityLabel={
          firstChip === "Popular" ? "Popular foods" : firstChip
        }
      />
      {foodCategories.map((cat) => (
        <Chip
          key={cat.key}
          label={cat.label}
          selected={category === cat.key}
          onPress={() => onCategory(cat.key)}
          accessibilityLabel={`${cat.label} foods`}
        />
      ))}
    </>
  );
  return (
    <View style={{ gap: 12 }}>
      <Field
        label="Search common foods"
        placeholder="Type a food: roti, eggs, apple…"
        hint="Suggestions show as you type, even with a typo."
        value={query}
        onChangeText={onQuery}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {wide ? (
        <View style={s.catsWrap}>{chips}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.cats}
          keyboardShouldPersistTaps="handled"
        >
          {chips}
        </ScrollView>
      )}
      <Text style={s.heading}>{heading}</Text>
      {results.length ? (
        <View style={s.list}>
          {results.map((food) => {
            const on = picked?.id === food.id;
            return (
              <View key={food.id} style={[s.item, on && s.itemOn]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${food.name}, ${food.serving}, ${food.kcal} calories`}
                  onPress={() => onPick(on ? null : food)}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.name}>{food.name}</Text>
                    <Text style={s.small}>{food.serving}</Text>
                    {reasons[food.id] ? (
                      <Text style={s.why}>{reasons[food.id]}</Text>
                    ) : null}
                  </View>
                  <Text style={s.kcal}>{food.kcal} kcal</Text>
                  <Icon
                    name={on ? "checkmark-circle" : "add-circle-outline"}
                    size={22}
                    color={c.primary}
                  />
                </Pressable>
                {on ? (
                  <View style={s.portion}>
                    <PortionChips
                      food={food}
                      servings={servings}
                      onChange={onServings}
                      kcalLeft={kcalLeft}
                      when={when}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {remaining > 0 && onShowMore ? (
            <Button
              label={`Show ${remaining} more`}
              kind="ghost"
              icon="chevron-down"
              onPress={onShowMore}
            />
          ) : null}
        </View>
      ) : (
        <View style={s.empty}>
          <Text style={s.emptyText}>
            No common food matches “{query.trim()}”.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => onTypeInstead(query.trim())}
            hitSlop={8}
          >
            <Text style={s.link}>Type it yourself</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cats: { gap: 8, paddingRight: 8 },
  catsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  heading: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.muted,
    textTransform: "uppercase",
  },
  list: { gap: 8 },
  item: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 14,
    backgroundColor: c.surface,
  },
  itemOn: { borderColor: c.primary, borderWidth: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 52,
  },
  name: { fontSize: 15, fontWeight: "600", color: c.text },
  small: { fontSize: 12, color: c.muted },
  kcal: { fontSize: 14, fontWeight: "700", color: c.text },
  total: { fontSize: 14, fontWeight: "600", color: c.text },
  after: { fontSize: 13, fontWeight: "600", color: c.primary },
  afterOver: { color: c.danger },
  why: { fontSize: 12, fontWeight: "600", color: c.primary },
  portion: { paddingHorizontal: 12, paddingBottom: 12 },
  empty: { gap: 6, paddingVertical: 4 },
  emptyText: { fontSize: 14, color: c.muted },
  link: { fontSize: 14, fontWeight: "700", color: c.primary },
});
