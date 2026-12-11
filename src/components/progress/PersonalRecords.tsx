import { Footprints } from "lucide-react";
import MedalBadge from "./MedalBadge";
import { MedalItem, MedalRow } from "./MedalRow";
import { Section } from "@/components/layout/Section";
import { formatDate } from "@/lib/utils";
import { formatRecord, type PersonalRecord } from "@/lib/progressStats";

export default function PersonalRecords({ records }: { records: PersonalRecord[] }) {
  return (
    <Section title="Personal Records">
      <MedalRow>
        {records.map((r) => {
          const earned = r.seconds !== null;
          return (
            <MedalItem key={r.id}>
              <MedalBadge earned={earned}>
                <span>{r.short}</span>
                <Footprints className="mt-1 h-4 w-4" />
              </MedalBadge>
              <p className="mt-2 font-semibold">{r.label}</p>
              <p className="font-semibold tabular-nums">{earned ? formatRecord(r.seconds!) : "--"}</p>
              <p className="text-sm text-muted-foreground">{r.date ? formatDate(r.date) : "Not yet"}</p>
            </MedalItem>
          );
        })}
      </MedalRow>
      <p className="text-xs text-muted-foreground">
        Estimated from the best average pace of runs at least this long.
      </p>
    </Section>
  );
}
