import { ChevronDown } from "lucide-react";
import MedalBadge from "@/components/progress/MedalBadge";
import { RACE_DISTANCES, raceKm, useRaceTimes } from "@/store/raceTimesStore";
import { format, isAfter, parseISO, startOfDay } from "date-fns";
import { RUNNA_PLAN_META } from "@/data/plans/runnaMain";
import { estimatedRaceRange, formatHms, formatRaceTime, weeksUntilRace } from "@/lib/runnaPlan";

// Marathon estimate from the current race times (Riegel), expandable to show its inputs.
export default function RaceEstimate({ title = "Estimated Race Time" }: { title?: string }) {
  const { short, long } = useRaceTimes();
  const inputs = [short, long].map((t) => ({ ...t, km: raceKm(t.distance) }));
  const { low, high } = estimatedRaceRange(inputs);
  const weeks = weeksUntilRace();
  const race  = parseISO(RUNNA_PLAN_META.raceDate);
  const when  = isAfter(startOfDay(new Date()), race)
    ? `Raced ${format(race, "MMM d")} · current fitness`
    : weeks === 0 ? "Race week" : `In ${weeks} week${weeks === 1 ? "" : "s"}`;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none flex-col gap-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold">{title}</p>
          <ChevronDown className="h-6 w-6 transition-transform group-open:rotate-180" />
        </div>
        <div className="flex items-center gap-4">
          <MedalBadge size={52}><span className="text-sm">42.2</span></MedalBadge>
          <div>
            <p className="text-sm text-muted-foreground">{when}</p>
            <p className="text-3xl font-bold tabular-nums">{formatHms(low)} - {formatHms(high)}</p>
          </div>
        </div>
      </summary>
      <div className="mt-4 flex flex-col gap-1 text-sm text-muted-foreground">
        <p>Riegel prediction from your current race times:</p>
        {inputs.map((t) => (
          <p key={t.distance}>
            <span className="font-medium text-foreground">{RACE_DISTANCES.find((d) => d.id === t.distance)!.badge}</span> {formatRaceTime(t.seconds)}
          </p>
        ))}
        <p>Change them under Manage Plan.</p>
      </div>
    </details>
  );
}
