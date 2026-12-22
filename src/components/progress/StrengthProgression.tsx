import { useState } from "react";
import { Link } from "react-router-dom";
import { useExercises } from "@/hooks/useExercises";
import { useProgressionSuggestion } from "@/hooks/useProgression";
import { useAuth } from "@/hooks/useAuth";
import ProgressionSuggestionCard from "@/components/progression/ProgressionSuggestionCard";
import OverloadHistoryChart from "@/components/progression/OverloadHistoryChart";
import { Section } from "@/components/layout/Section";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/state";
import { Stat } from "@/components/ui/stat";

export default function StrengthProgression() {
  const { user } = useAuth();
  const { data: exercises = [] } = useExercises("strength");
  const [selectedId, setSelectedId] = useState<string>("");
  const exerciseId = selectedId || exercises[0]?.id || "";
  const { data: progData } = useProgressionSuggestion(user?.id ?? "", exerciseId);
  const exerciseName = exercises.find((e) => e.id === exerciseId)?.name ?? "";

  return (
    <Section title="Strength Progression">
      <Select aria-label="Exercise" value={selectedId || exerciseId} onChange={(e) => setSelectedId(e.target.value)}>
        {exercises.map((ex) => (
          <option key={ex.id} value={ex.id}>{ex.name}</option>
        ))}
      </Select>

      {progData ? (
        <>
          <ProgressionSuggestionCard exerciseName={exerciseName} suggestion={progData.suggestion} />
          <Card>
            <CardContent className="grid grid-cols-2 gap-stack">
              <Stat label="Strategy"><span className="capitalize">{progData.rule.strategy.replace(/_/g, " ")}</span></Stat>
              <Stat label="Rep Range">{progData.rule.rep_range_min}–{progData.rule.rep_range_max}</Stat>
              <Stat label="Sets">{progData.rule.target_sets}</Stat>
              <Stat label="Increment">{progData.rule.weight_increment_kg} kg</Stat>
            </CardContent>
          </Card>
          <OverloadHistoryChart exerciseName={exerciseName} data={[]} />
        </>
      ) : (
        <EmptyState>
          <p>No progression data yet.</p>
          <p className="mt-1">Set up a progression rule, then log a session.</p>
          {exerciseId && (
            <Link to={`/exercises/${exerciseId}`} className="mt-2 inline-block font-semibold text-foreground underline underline-offset-4">
              Set up a rule
            </Link>
          )}
        </EmptyState>
      )}
    </Section>
  );
}
