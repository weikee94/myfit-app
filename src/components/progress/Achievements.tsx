import { Bike, Dumbbell, Footprints, Waves } from "lucide-react";
import MedalBadge from "./MedalBadge";
import { MedalItem, MedalRow } from "./MedalRow";
import { Section } from "@/components/layout/Section";
import { cn, formatDate } from "@/lib/utils";
import type { Achievement } from "@/lib/progressStats";
import type { WorkoutType } from "@/types/workout";

const ICON: Record<WorkoutType, typeof Bike> = { strength: Dumbbell, run: Footprints, bike: Bike, swim: Waves };

export default function Achievements({ items }: { items: Achievement[] }) {
  return (
    <Section title="Achievements">
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Log your first workouts to start earning badges.</p>
      ) : (
        <MedalRow>
          {items.map((a) => {
            const Icon   = ICON[a.icon];
            const earned = a.date !== null;
            const milestone = a.tone !== "gold";
            return (
              <MedalItem key={a.id}>
                <MedalBadge shape={milestone && earned ? "shield" : "hex"} tone={a.tone} earned={earned}>
                  <span>{a.badge}</span>
                  {milestone && earned && <Icon className="mt-1 h-7 w-7" strokeWidth={2.5} />}
                </MedalBadge>
                <p className={cn("mt-2 font-semibold", !earned && "text-muted-foreground")}>{a.title}</p>
                {earned && <p className="text-sm text-muted-foreground">{formatDate(a.date!)}</p>}
              </MedalItem>
            );
          })}
        </MedalRow>
      )}
    </Section>
  );
}
