import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cardVariants } from "@/components/ui/variants";
import { StatTile } from "@/components/ui/stat";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Page, PageHeader } from "@/components/layout/Page";
import { Section } from "@/components/layout/Section";
import RaceEstimate from "@/components/runna-plan/RaceEstimate";
import SessionSquare from "@/components/runna-plan/SessionSquare";
import { RUNNA_MAIN } from "@/data/plans/runnaMain";
import { cn } from "@/lib/utils";
import { RUN_TYPES, type RunType } from "@/lib/runnaPlan";

const TYPES: RunType[] = ["easy", "intervals", "tempo", "hills", "long", "strength"];

const NOTE_LINKS = [
  { to: "/plan/notes?tab=runs",      label: "Running plan notes",   sub: "Gates, fueling, no-hill alternatives, race week" },
  { to: "/plan/notes?tab=weeks",     label: "Strength plan",        sub: "Week-by-week strength sessions and changes" },
  { to: "/plan/notes?tab=rules",     label: "Rules",                sub: "Replacement rules and push/pull balance" },
  { to: "/plan/notes?tab=paces",     label: "Pace chart",           sub: "Hansons pace reference" },
  { to: "/plan/notes?tab=badminton", label: "羽球",                  sub: "Badminton practice" },
];

export default function PlanOverviewPage() {
  const navigate = useNavigate();
  return (
    <Page>
      <PageHeader title="Plan Overview" onBack={() => navigate(-1)} />
      <Tabs defaultValue="structure" className="flex flex-col gap-section">
        <TabsList variant="underline">
          <TabsTrigger value="structure">Structure</TabsTrigger>
          <TabsTrigger value="methodology">Methodology</TabsTrigger>
        </TabsList>

        <TabsContent value="structure" className="mt-0 flex flex-col gap-section">
          <Section title="Learn more about your plan" description="View your estimated race time and understand the different types of runs in your plan.">
            <Card>
              <CardContent><RaceEstimate title="Estimated Marathon Time" /></CardContent>
            </Card>
          </Section>
          <Section title="Types of run">
            {TYPES.map((t) => (
              <details key={t} className={cn(cardVariants(), "group")}>
                <summary className="flex cursor-pointer list-none items-center gap-4 p-card [&::-webkit-details-marker]:hidden">
                  <SessionSquare type={t} />
                  <span className="flex-1 text-subheading">{RUN_TYPES[t].label}</span>
                  <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="px-card pb-card text-muted-foreground">{RUN_TYPES[t].about}</p>
              </details>
            ))}
          </Section>
        </TabsContent>

        <TabsContent value="methodology" className="mt-0 flex flex-col gap-section">
          <Card>
            <CardContent>
              <p className="mb-3 font-semibold">{RUNNA_MAIN.pacesTitle}</p>
              <div className="grid grid-cols-2 gap-2">
                {RUNNA_MAIN.paces.map((p) => <StatTile key={p.key} label={p.label}>{p.pace}</StatTile>)}
              </div>
            </CardContent>
          </Card>
          <div className="flex flex-col gap-stack">
            {NOTE_LINKS.map((l) => (
              <Link key={l.to} to={l.to} className={cn(cardVariants({ interactive: true }), "flex items-center gap-3 p-card")}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{l.label}</p>
                  <p className="text-sm text-muted-foreground">{l.sub}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
