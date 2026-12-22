import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchWorkouts, fetchWorkoutById, createWorkout, deleteWorkout,
         finalizeStrengthWorkout, fetchWeekWorkouts, fetchAllCompletedWorkouts,
         fetchWorkoutLaps, fetchWorkoutStreams } from "@/api/workouts";
import type { WorkoutInsert } from "@/types/database";
import type { ActiveExercise } from "@/store/workoutSessionStore";

export function useWorkouts() {
  return useQuery({ queryKey: ["workouts"], queryFn: () => fetchWorkouts() });
}

export function useWorkout(id: string) {
  return useQuery({ queryKey: ["workouts", id], queryFn: () => fetchWorkoutById(id), enabled: !!id });
}

// Laps / streams only exist for synced or imported activities, so hand-logged ones never query them.
export function useWorkoutLaps(workoutId: string, enabled: boolean) {
  return useQuery({ queryKey: ["workout-laps", workoutId], queryFn: () => fetchWorkoutLaps(workoutId), enabled: !!workoutId && enabled });
}

export function useWorkoutStreams(workoutId: string, enabled: boolean) {
  return useQuery({ queryKey: ["workout-streams", workoutId], queryFn: () => fetchWorkoutStreams(workoutId), enabled: !!workoutId && enabled });
}

export function useAllCompletedWorkouts() {
  return useQuery({ queryKey: ["workouts", "all-completed"], queryFn: fetchAllCompletedWorkouts });
}

export function useWeekWorkouts() {
  return useQuery({ queryKey: ["workouts", "week"], queryFn: fetchWeekWorkouts });
}

export function useCreateWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (workout: WorkoutInsert) => createWorkout(workout),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ["workouts"] }),
  });
}

export function useDeleteWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteWorkout(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ["workouts"] }),
  });
}

export function useFinalizeStrengthWorkout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ workoutId, exercises }: { workoutId: string; exercises: ActiveExercise[] }) =>
      finalizeStrengthWorkout(workoutId, exercises),
    onSuccess:  () => Promise.all([
      qc.invalidateQueries({ queryKey: ["workouts"] }),
      qc.invalidateQueries({ queryKey: ["progression-suggestion"] }),
    ]),
  });
}
