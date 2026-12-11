import { useMemo } from "react";
import { LoadingState } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import { SectionStack } from "@/components/layout/Section";
import ActivityTrend from "@/components/progress/ActivityTrend";
import PersonalRecords from "@/components/progress/PersonalRecords";
import AllTimeStats from "@/components/progress/AllTimeStats";
import Achievements from "@/components/progress/Achievements";
import LatestActivity from "@/components/progress/LatestActivity";
import StrengthProgression from "@/components/progress/StrengthProgression";
import { useAllCompletedWorkouts } from "@/hooks/useWorkouts";
import { achievements, personalRecords, totals } from "@/lib/progressStats";

export default function ProgressPage() {
  const { data: workouts = [], isLoading } = useAllCompletedWorkouts();

  const records = useMemo(() => personalRecords(workouts.filter((w) => w.type === "run")), [workouts]);
  const badges  = useMemo(() => achievements(workouts), [workouts]);
  const allTime = useMemo(() => totals(workouts), [workouts]);

  return (
    <Page>
      <PageHeader title="Progress" />
      {isLoading ? (
        <LoadingState label="Loading progress" />
      ) : (
        <SectionStack>
          <ActivityTrend workouts={workouts} />
          <PersonalRecords records={records} />
          <AllTimeStats totals={allTime} />
          <Achievements items={badges} />
          <LatestActivity workout={workouts[0]} />
          <StrengthProgression />
        </SectionStack>
      )}
    </Page>
  );
}
