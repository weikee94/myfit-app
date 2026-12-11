import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import RunnaToday from "@/components/plan/RunnaToday";
import WeekSummaryCard from "@/components/dashboard/WeekSummaryCard";
import RecentWorkoutsWidget from "@/components/dashboard/RecentWorkoutsWidget";
import TrainingLoadChart from "@/components/dashboard/TrainingLoadChart";
import { useDashboard } from "@/hooks/useDashboard";
import { useWorkouts } from "@/hooks/useWorkouts";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { summary, recentWorkouts, isLoading } = useDashboard();
  const { data: allWorkouts = [] } = useWorkouts();

  return (
    <Page>
      <PageHeader
        title="Dashboard"
        actions={
          <Button size="sm" onClick={() => navigate("/workouts/new")}>
            <Plus className="h-4 w-4" /> Log Workout
          </Button>
        }
      />
      <RunnaToday />
      {isLoading ? <LoadingState label="加载训练统计" /> : <WeekSummaryCard data={summary} />}
      <RecentWorkoutsWidget workouts={recentWorkouts} />
      <TrainingLoadChart workouts={allWorkouts} />
    </Page>
  );
}
