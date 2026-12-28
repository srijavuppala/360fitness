import { StyleSheet, Text, View } from "react-native";
import type { Units } from "../../../api/types";
import { shortDate } from "../../../shared/lib/dates";
import { colors as c, radius } from "../../../shared/ui/theme";
import { ESTIMATE_DISCLAIMER, noticeText } from "../../health/logic/healthCopy";
import type { HealthGoal } from "../../health/logic/healthGoal";
import { directionText, type PlanTargets } from "../logic/targets";
import { visibleNotes, visibleNotices } from "../logic/estimateNotes";
import { MacroRing } from "./MacroRing";

/**
 * The daily estimate: calories in a ring split by protein, carbs and fat,
 * the pace in one line, any short notes, and "an estimate, not medical advice".
 */
export function EstimateCard({
  targets,
  goal,
  units,
  title = "ESTIMATED DAILY CALORIES",
  hideUnknown = false,
}: {
  targets: PlanTargets;
  goal: Pick<HealthGoal, "flagged" | "notices">;
  units: Units;
  title?: string;
  hideUnknown?: boolean;
}) {
  return (
    <View style={s.card} accessibilityLiveRegion="polite">
      <Text style={s.kicker}>{title}</Text>
      <MacroRing
        kcal={targets.kcal}
        proteinG={targets.proteinG}
        carbsG={targets.carbsG}
        fatG={targets.fatG}
        flagged={goal.flagged}
      />
      <Text style={s.line}>
        {directionText(targets.direction, targets.weeklyChangeKg, units)}
        {targets.weeksToGoal && targets.goalDate
          ? `, about ${targets.weeksToGoal} weeks (around ${shortDate(targets.goalDate)})`
          : ""}
        .
      </Text>
      {visibleNotes(targets.notes).map((n) => (
        <Text key={n} style={s.warn}>
          {n}
        </Text>
      ))}
      {visibleNotices(goal.notices, { hideUnknown }).map((n) => (
        <Text key={n} style={s.hint}>
          {noticeText[n]}
        </Text>
      ))}
      <Text style={s.hint}>{ESTIMATE_DISCLAIMER}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    gap: 12,
    alignItems: "center",
    padding: 16,
    borderRadius: radius.tile,
    backgroundColor: c.sage,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: c.primary,
  },
  line: {
    fontSize: 15,
    fontWeight: "600",
    color: c.text,
    textAlign: "center",
  },
  warn: { fontSize: 13, color: c.danger, lineHeight: 18, textAlign: "center" },
  hint: { fontSize: 13, color: c.muted, lineHeight: 18, textAlign: "center" },
});
