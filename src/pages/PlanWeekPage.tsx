import { useParams, useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import { Badge } from "@/components/ui/badge";
import PlanSessionCard, { PlanNoteBlock } from "@/components/plan/PlanSessionCard";
import { RUNNA_MARATHON_PLAN } from "@/data/plans/runnaMarathon";

export default function PlanWeekPage() {
  const { week } = useParams<{ week: string }>();
  const navigate = useNavigate();
  const data = RUNNA_MARATHON_PLAN.weeks.find((w) => w.week === Number(week));

  if (!data) return <EmptyState>Week not found.</EmptyState>;

  return (
    <Page>
      <PageHeader
        title={`Week ${data.week}`}
        subtitle={data.subtitle}
        onBack={() => navigate(-1)}
        actions={<Badge variant="strength">{data.week} / {RUNNA_MARATHON_PLAN.totalWeeks}</Badge>}
      />

      {data.notes?.map((note, i) => <PlanNoteBlock key={i} note={note} />)}

      <div className="flex flex-col gap-stack">
        {data.sessions.map((session) => (
          <PlanSessionCard key={session.day} session={session} />
        ))}
      </div>
    </Page>
  );
}
