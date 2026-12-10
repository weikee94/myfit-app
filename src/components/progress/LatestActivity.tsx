import SectionHeader from "./SectionHeader";
import ActivityCard from "@/components/activity/ActivityCard";
import type { Workout } from "@/types/workout";

export default function LatestActivity({ workout }: { workout: Workout | undefined }) {
  return (
    <section className="flex flex-col gap-5">
      <SectionHeader title="Your Activities" to="/workouts" />
      {workout ? <ActivityCard workout={workout} /> : <p className="text-sm text-muted-foreground">No completed activities yet.</p>}
    </section>
  );
}
