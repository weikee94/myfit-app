import { useParams, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/state";
import { Stat } from "@/components/ui/stat";
import { Page, PageHeader } from "@/components/layout/Page";
import { useWorkout, useDeleteWorkout } from "@/hooks/useWorkouts";
import { formatDate, formatDuration, sportLabel } from "@/lib/utils";

export default function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: workout, isLoading } = useWorkout(id!);
  const deleteWorkout = useDeleteWorkout();

  if (isLoading) return <LoadingState />;
  if (!workout)  return <EmptyState>Workout not found.</EmptyState>;

  const handleDelete = async () => {
    if (!confirm("Delete this workout?")) return;
    await deleteWorkout.mutateAsync(workout.id);
    navigate("/workouts");
  };

  return (
    <Page>
      <PageHeader
        title={workout.name ?? sportLabel(workout.type)}
        onBack={() => navigate(-1)}
        actions={<Badge variant={workout.type}>{sportLabel(workout.type)}</Badge>}
      />

      <Card>
        <CardContent className="grid grid-cols-2 gap-stack">
          <Stat label="Date">{formatDate(workout.date)}</Stat>
          {workout.duration_minutes && <Stat label="Duration">{formatDuration(workout.duration_minutes)}</Stat>}
          {workout.distance_km     && <Stat label="Distance">{workout.distance_km} km</Stat>}
          {workout.avg_heart_rate  && <Stat label="Avg HR">{workout.avg_heart_rate} bpm</Stat>}
          {workout.avg_power_watts && <Stat label="Avg Power">{workout.avg_power_watts} W</Stat>}
          {workout.session_rpe     && <Stat label="RPE">{workout.session_rpe}/10</Stat>}
        </CardContent>
      </Card>

      {workout.notes && (
        <Card>
          <CardContent>
            <p className="text-sm text-muted-foreground">{workout.notes}</p>
          </CardContent>
        </Card>
      )}

      {workout.type === "strength" && workout.workout_exercises?.length > 0 && (
        <div className="flex flex-col gap-stack">
          {workout.workout_exercises.map((we) => (
            <Card key={we.id}>
              <CardHeader><CardTitle className="text-foreground">{we.exercise?.name}</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-1 pb-1 text-xs font-medium text-muted-foreground">
                  <span>Set</span><span className="text-center">kg</span><span className="text-center">Reps</span><span className="text-center">RPE</span>
                </div>
                {we.workout_sets?.map((s) => (
                  <div key={s.id} className="grid grid-cols-4 gap-1 py-1 text-sm tabular-nums">
                    <span className="text-muted-foreground">{s.set_number}</span>
                    <span className="text-center">{s.weight_kg ?? "—"}</span>
                    <span className="text-center">{s.actual_reps ?? "—"}</span>
                    <span className="text-center">{s.rpe ?? (s.rir !== null ? `RIR ${s.rir}` : "—")}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Button variant="destructive" size="sm" onClick={handleDelete}>
        <Trash2 className="h-4 w-4" /> Delete Workout
      </Button>
    </Page>
  );
}
