import ActivityCard from "@/components/activity/ActivityCard";
import { EmptyState } from "@/components/ui/state";
import { Section } from "@/components/layout/Section";
import type { Workout } from "@/types/workout";

export default function LatestActivity({ workout }: { workout: Workout | undefined }) {
  return (
    <Section title="Your Activities" to="/workouts">
      {workout ? <ActivityCard workout={workout} /> : <EmptyState className="py-4">No completed activities yet.</EmptyState>}
    </Section>
  );
}
