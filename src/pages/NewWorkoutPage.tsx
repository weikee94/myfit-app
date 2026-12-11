import { useState } from "react";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Page, PageHeader } from "@/components/layout/Page";
import WorkoutTypeSelector from "@/components/workout/WorkoutTypeSelector";
import EnduranceWorkoutForm from "@/components/workout/EnduranceWorkoutForm";
import ActiveWorkoutPanel from "@/components/workout/ActiveWorkoutPanel";
import { useCreateWorkout } from "@/hooks/useWorkouts";
import { useWorkoutSession } from "@/store/workoutSessionStore";
import { useAuth } from "@/hooks/useAuth";
import type { WorkoutInsert } from "@/types/database";
import type { WorkoutType } from "@/types/workout";

export default function NewWorkoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [type, setType] = useState<WorkoutType>("strength");
  const createWorkout   = useCreateWorkout();
  const session         = useWorkoutSession();

  const handleStartStrength = async () => {
    if (!user) return;
    const workout = await createWorkout.mutateAsync({
      user_id:    user.id,
      type:       "strength",
      date:       format(new Date(), "yyyy-MM-dd"),
      completed:  false,
      started_at: new Date().toISOString(),
    });
    session.startSession(workout.id, "strength");
  };

  const handleEnduranceSubmit = async (data: WorkoutInsert) => {
    if (!user) return;
    await createWorkout.mutateAsync({
      ...data,
      user_id:      user.id,
      completed:    true,
      completed_at: new Date().toISOString(),
    });
    navigate("/workouts");
  };

  if (session.isActive) {
    return (
      <Page>
        <PageHeader title="Active Session" />
        <ActiveWorkoutPanel />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title="New Workout" subtitle="Select a type to get started." onBack={() => navigate(-1)} />

      <WorkoutTypeSelector value={type} onChange={setType} />

      {type === "strength" ? (
        <div className="flex flex-col gap-stack">
          <p className="text-sm text-muted-foreground">
            Start a live session and log sets as you train.
          </p>
          <button
            onClick={handleStartStrength}
            disabled={createWorkout.isPending}
            className="flex h-32 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-strength/40 text-strength transition-colors hover:bg-strength/10 active:bg-strength/10"
          >
            <span className="text-display-sm">🏋️</span>
            <span className="font-medium">{createWorkout.isPending ? "Starting…" : "Start Strength Session"}</span>
          </button>
        </div>
      ) : (
        <EnduranceWorkoutForm
          type={type as "swim" | "bike" | "run"}
          onSubmit={handleEnduranceSubmit}
          isLoading={createWorkout.isPending}
        />
      )}
    </Page>
  );
}
