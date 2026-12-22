import { router } from "expo-router";
import type { HealthAnswers } from "../../../api/types";
import { Body, Button, Card, CardTitle } from "../../../shared/ui/components";
import { conditionsLine } from "../../health/logic/health";

/**
 * Today's shortcut to the same health questions asked in onboarding. Changing
 * the answers works the daily goal out again, so the numbers stay in step.
 */
export function HealthCard({ health }: { health: HealthAnswers | null }) {
  return (
    <Card>
      <CardTitle>Health conditions</CardTitle>
      <Body muted>
        {health
          ? `Shared: ${conditionsLine(health)}`
          : "Not shared yet. Your daily goal is a general estimate."}
      </Body>
      <Button
        label={health ? "Review my health answers" : "Add health conditions"}
        kind="secondary"
        icon="heart-outline"
        onPress={() => router.push("/health")}
      />
    </Card>
  );
}
