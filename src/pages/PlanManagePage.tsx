import { useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/layout/Page";
import { Section } from "@/components/layout/Section";
import MedalBadge from "@/components/progress/MedalBadge";
import RaceTimeEditor from "@/components/runna-plan/RaceTimeEditor";
import { RUNNA_PLAN_META as meta } from "@/data/plans/runnaMain";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Card className="px-card py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-base">{value}</p>
    </Card>
  );
}

// Race times are editable (and saved on this device); the rest mirrors the plan's Runna settings,
// which are changed in Runna and copied into runnaMain.ts.
export default function PlanManagePage() {
  const navigate = useNavigate();
  return (
    <Page>
      <PageHeader title="Manage Plan" onBack={() => navigate(-1)} />

      <div className="flex items-center gap-4">
        <MedalBadge shape="shield" tone="race" size="md">42.2</MedalBadge>
        <div>
          <p className="text-heading">{meta.name}</p>
          <p className="text-muted-foreground">Race: {format(parseISO(meta.raceDate), "MMM d, yyyy")}</p>
        </div>
      </div>

      <Section title="Training Preferences" description="How much training ramps up, and how hard the hard runs feel.">
        {meta.preferences.map((p) => <Row key={p.label} {...p} />)}
      </Section>

      <Section title="Current race times" description="A shorter and a longer race time; the race-time estimate is based on these.">
        <RaceTimeEditor />
      </Section>

      <Section title="Running schedule">
        {meta.schedule.map((p) => <Row key={p.label} {...p} />)}
      </Section>

      <Section title="Recovery">
        <Row label="After race day" value={meta.recovery} />
      </Section>

      <p className="text-sm text-muted-foreground">Race times are saved on this device and update the race estimate. The other settings describe how this plan was built.</p>
    </Page>
  );
}
