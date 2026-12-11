import { useNavigate } from "react-router-dom";
import { Page, PageHeader } from "@/components/layout/Page";
import { Badge } from "@/components/ui/badge";
import HansonsSchedule from "@/components/plan/HansonsSchedule";
import { RUNNA_MAIN } from "@/data/plans/runnaMain";

export default function HansonsSchedulePage() {
  const navigate = useNavigate();

  return (
    <Page>
      <PageHeader
        title="汉森 · 2026 Tokyo"
        onBack={() => navigate(-1)}
        actions={<Badge variant="secondary">参考</Badge>}
      />
      <p className="text-sm text-muted-foreground">{RUNNA_MAIN.footnote.relations[1]}</p>
      <HansonsSchedule />
    </Page>
  );
}
