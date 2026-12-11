import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/state";
import { workoutMinutes } from "@/lib/progressStats";
import { formatDate, formatDuration, sportLabel } from "@/lib/utils";
import type { Workout } from "@/types/workout";

export default function RecentWorkoutsWidget({ workouts }: { workouts: Workout[] }) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Workouts</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col">
        {workouts.length === 0 && <EmptyState className="py-4">No workouts yet this week.</EmptyState>}
        {workouts.map((w) => (
          <button
            key={w.id}
            onClick={() => navigate(`/workouts/${w.id}`)}
            className="flex items-center justify-between rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-accent/50 active:bg-accent/50"
          >
            <div>
              <p className="text-sm font-medium">{w.name ?? sportLabel(w.type)}</p>
              <p className="text-xs text-muted-foreground">
                {formatDate(w.date)}{workoutMinutes(w) ? ` · ${formatDuration(Math.round(workoutMinutes(w)))}` : ""}
              </p>
            </div>
            <Badge variant={w.type}>{sportLabel(w.type)}</Badge>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
