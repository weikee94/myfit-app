import { useParams, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, LoadingState } from "@/components/ui/state";
import { Stat } from "@/components/ui/stat";
import { Page, PageHeader } from "@/components/layout/Page";
import LapsTable from "@/components/activity/LapsTable";
import RouteTrace from "@/components/run/RouteTrace";
import { useEffect, useRef } from "react";
import { useEnrichStravaActivity } from "@/hooks/useStrava";
import { useWorkout, useDeleteWorkout, useWorkoutLaps } from "@/hooks/useWorkouts";
import { avgPace, formatClock, formatPaceShort, workoutMinutes } from "@/lib/progressStats";
import { routeSegments } from "@/lib/polyline";
import { SOURCE_LABEL, formatDate, formatDuration, sportLabel } from "@/lib/utils";

export default function WorkoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: workout, isLoading } = useWorkout(id!);
  const deleteWorkout = useDeleteWorkout();
  const synced = !!workout && (workout.source ?? "manual") !== "manual";
  const { data: laps = [] } = useWorkoutLaps(id!, synced);

  // A Strava activity arrives as a summary; its laps, splits and streams are fetched the first time it is opened.
  const enrich = useEnrichStravaActivity();
  const tried = useRef(false);
  const needsDetail = workout?.source === "strava" && !workout.detail_synced_at;
  useEffect(() => {
    if (needsDetail && !tried.current) { tried.current = true; enrich.mutate(workout.id); }
  }, [needsDetail, workout, enrich]);

  if (isLoading) return <LoadingState />;
  if (!workout)  return <EmptyState>Workout not found.</EmptyState>;

  const handleDelete = async () => {
    if (!confirm("Delete this workout?")) return;
    await deleteWorkout.mutateAsync(workout.id);
    navigate("/workouts");
  };

  const minutes  = workoutMinutes(workout);
  const pace     = workout.type === "run" ? avgPace(workout) : null;
  const segments = routeSegments(workout.route_polyline);
  const subtitle = [SOURCE_LABEL[workout.source ?? "manual"], workout.device_name].filter(Boolean).join(" · ");

  return (
    <Page>
      <PageHeader
        title={workout.name ?? sportLabel(workout.type)}
        subtitle={subtitle || undefined}
        onBack={() => navigate(-1)}
        actions={<Badge variant={workout.type}>{sportLabel(workout.type)}</Badge>}
      />

      <Card>
        <CardContent className="grid grid-cols-2 gap-stack">
          <Stat label="Date">{formatDate(workout.date)}</Stat>
          {minutes > 0 && <Stat label="Duration">{workout.moving_seconds != null ? formatClock(minutes) : formatDuration(Math.round(minutes))}</Stat>}
          {!!workout.distance_km && <Stat label="Distance">{workout.distance_km} km</Stat>}
          {!!pace && <Stat label="Avg pace">{formatPaceShort(pace)}</Stat>}
          {workout.elevation_gain_m != null && <Stat label="Elevation">{Math.round(workout.elevation_gain_m)} m</Stat>}
          {!!workout.avg_heart_rate && <Stat label="Avg HR">{workout.avg_heart_rate} bpm</Stat>}
          {!!workout.max_heart_rate && <Stat label="Max HR">{workout.max_heart_rate} bpm</Stat>}
          {!!workout.avg_power_watts && <Stat label="Avg Power">{workout.avg_power_watts} W</Stat>}
          {!!workout.avg_cadence && <Stat label="Cadence">{Math.round(workout.avg_cadence)} {workout.type === "bike" ? "rpm" : "spm"}</Stat>}
          {!!workout.calories && <Stat label="Calories">{workout.calories} kcal</Stat>}
          {!!workout.session_rpe && <Stat label="RPE">{workout.session_rpe}/10</Stat>}
        </CardContent>
      </Card>

      {segments.length > 0 && (
        <div className="h-56 overflow-hidden rounded-card border bg-map-grid">
          <RouteTrace segments={segments} />
        </div>
      )}

      {needsDetail && enrich.isPending && <p className="text-sm text-muted-foreground">Loading splits from Strava…</p>}
      <LapsTable laps={laps} sport={workout.type} />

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

      {workout.source === "strava" && <p className="text-xs text-muted-foreground">Powered by Strava</p>}

      <Button variant="destructive" size="sm" onClick={handleDelete}>
        <Trash2 className="h-4 w-4" /> Delete Workout
      </Button>
    </Page>
  );
}
