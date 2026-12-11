import type { WorkoutRow, WorkoutInsert, WorkoutExerciseRow, WorkoutSetRow, ExerciseRow, WorkoutStreamRow, WorkoutLapRow } from "./database";

export type { WorkoutType, SportType, ActivitySource } from "./database";
export type { WorkoutStreamRow, WorkoutLapRow };
export type Workout          = WorkoutRow;
export type { WorkoutInsert };
export type WorkoutExercise  = WorkoutExerciseRow;
export type WorkoutSet       = WorkoutSetRow;

export interface WorkoutWithExercises extends WorkoutRow {
  workout_exercises: Array<
    WorkoutExerciseRow & {
      exercise: ExerciseRow;
      workout_sets: WorkoutSetRow[];
    }
  >;
}

export interface WeekSummary {
  swimMinutes:      number;
  bikeMinutes:      number;
  runMinutes:       number;
  strengthSessions: number;
  totalSessions:    number;
}
