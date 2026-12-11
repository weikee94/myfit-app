import { Waves, Bike, Footprints, Dumbbell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SPORT_STYLE, formatDuration } from "@/lib/utils";
import type { WeekSummary } from "@/types/workout";

interface Props { data: WeekSummary }

const SPORTS = [
  { key: "swimMinutes"      as const, icon: Waves,      label: "Swim",     style: SPORT_STYLE.swim,     isMin: true  },
  { key: "bikeMinutes"      as const, icon: Bike,       label: "Bike",     style: SPORT_STYLE.bike,     isMin: true  },
  { key: "runMinutes"       as const, icon: Footprints, label: "Run",      style: SPORT_STYLE.run,      isMin: true  },
  { key: "strengthSessions" as const, icon: Dumbbell,   label: "Strength", style: SPORT_STYLE.strength, isMin: false },
];

export default function WeekSummaryCard({ data }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>This Week</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-4 gap-stack">
        {SPORTS.map(({ key, icon: Icon, label, style, isMin }) => (
          <div key={key} className="flex flex-col items-center gap-1.5">
            <Icon className={`h-5 w-5 ${style.text}`} />
            <p className="text-base font-semibold tabular-nums">
              {isMin
                ? data[key] > 0 ? formatDuration(data[key] as number) : "—"
                : data[key] > 0 ? `${data[key]}x` : "—"
              }
            </p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
