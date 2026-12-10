import { useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X } from "lucide-react";
import MedalBadge from "@/components/progress/MedalBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatRaceTime } from "@/lib/runnaPlan";
import { RACE_DISTANCES, useRaceTimes, type RaceDistance } from "@/store/raceTimesStore";

const SLOTS = {
  short: { label: "5k/10k time",             options: ["5k", "10k"] as RaceDistance[] },
  long:  { label: "Half/full marathon time", options: ["half", "marathon"] as RaceDistance[] },
};

function TimeField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col items-center gap-1">
      <input
        type="number" inputMode="numeric" min={0} max={max} value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(0, Number(e.target.value) || 0)))}
        className="h-14 w-20 rounded-xl bg-muted text-center text-2xl font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-run"
      />
      <span className="text-xs text-muted-foreground">{label}</span>
    </label>
  );
}

// Runna's "Current race times" rows; tapping one opens the distance chips + h/m/s entry.
export default function RaceTimeEditor() {
  const times = useRaceTimes();
  const [editing, setEditing] = useState<"short" | "long" | null>(null);
  const [distance, setDistance] = useState<RaceDistance>("5k");
  const [hms, setHms] = useState([0, 0, 0]);

  const open = (slot: "short" | "long") => {
    const t = times[slot];
    setDistance(t.distance);
    setHms([Math.floor(t.seconds / 3600), Math.floor((t.seconds % 3600) / 60), t.seconds % 60]);
    setEditing(slot);
  };
  const seconds = hms[0] * 3600 + hms[1] * 60 + hms[2];
  const meta = (d: RaceDistance) => RACE_DISTANCES.find((r) => r.id === d)!;

  return (
    <div className="flex flex-col gap-3">
      {(["short", "long"] as const).map((slot) => {
        const t = times[slot];
        return (
          <button key={slot} onClick={() => open(slot)} className="flex items-center gap-4 rounded-2xl border bg-card px-5 py-4 text-left hover:bg-accent/40">
            <MedalBadge size={44}><span className="text-xs">{meta(t.distance).badge}</span></MedalBadge>
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">{SLOTS[slot].label}</p>
              <p className="text-lg tabular-nums">{formatRaceTime(t.seconds)} - {meta(t.distance).label === "5k" || meta(t.distance).label === "10k" ? `${meta(t.distance).km}km` : meta(t.distance).label}</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </button>
        );
      })}

      {editing && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg rounded-t-3xl bg-background p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3 className="text-2xl font-bold">What's your estimated <span className="text-run">current</span> race time?</h3>
              <button onClick={() => setEditing(null)} aria-label="Close"><X className="h-6 w-6" /></button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">Choose a time reflective of your current fitness level - don't use an out of date PB or goal time!</p>
            <div className="mb-6 flex gap-2">
              {SLOTS[editing].options.map((d) => (
                <button
                  key={d}
                  onClick={() => setDistance(d)}
                  className={cn("rounded-full px-4 py-1.5 text-sm font-medium", distance === d ? "bg-run text-white" : "bg-muted text-muted-foreground")}
                >
                  {meta(d).label}
                </button>
              ))}
            </div>
            <p className="mb-4 text-center font-medium">
              I can currently run a <span className="text-run">{meta(distance).label}</span> in {formatRaceTime(seconds)}
            </p>
            <div className="mb-6 flex items-start justify-center gap-2">
              <TimeField label="h" value={hms[0]} max={9}  onChange={(n) => setHms([n, hms[1], hms[2]])} />
              <span className="pt-3 text-2xl">:</span>
              <TimeField label="m" value={hms[1]} max={59} onChange={(n) => setHms([hms[0], n, hms[2]])} />
              <span className="pt-3 text-2xl">:</span>
              <TimeField label="s" value={hms[2]} max={59} onChange={(n) => setHms([hms[0], hms[1], n])} />
            </div>
            <Button
              className="h-12 w-full rounded-full text-base"
              disabled={seconds < 60}
              onClick={() => { times.setTime(editing, { distance, seconds }); setEditing(null); }}
            >
              Save
            </Button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
