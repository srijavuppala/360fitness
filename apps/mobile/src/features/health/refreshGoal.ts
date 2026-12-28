import { api } from "../../api/client";
import type { HealthAnswers } from "../../api/types";
import { goalsAfterHealthChange } from "./logic/healthGoal";

/**
 * When the goal was worked out from a plan, work it out again with the new
 * health answers (or none), so Today shows the right numbers straight away.
 * Used by every screen that saves or removes health answers.
 */
export async function refreshGoal(health: HealthAnswers | null) {
  const goals = await api.goals.get();
  const next = goalsAfterHealthChange(goals, health);
  if (next) await api.goals.save(next);
}
