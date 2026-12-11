import { useState } from "react";
import { ChevronRight } from "lucide-react";
import MedalBadge from "@/components/progress/MedalBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatRaceTime } from "@/lib/runnaPlan";
import { RACE_DISTANCES, useRaceTimes, type RaceDistance } from "@/store/raceTimesStore";

const SLOTS = {
  short: { label: "5k/10k time",             options: ["5k", "10k"] as RaceDistance[] },
  long:  { label: "Half/full marathon time", options: ["half", "marathon"] as RaceDistance[] },
};

const meta = (d: RaceDistance) => RACE_DISTANCES.find((r) => r.id === d)!;

function TimeField({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="flex flex-col items-center gap-1">
      <Input
        type="number" inputMode="numeric" min={0} max={max} value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(0, Number(e.target.value) || 0)))}
        className="h-14 w-20 bg-muted text-center text-metric tabular-nums"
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

  return (
    <div className="flex flex-col gap-stack">
      {(["short", "long"] as const).map((slot) => {
        const t = times[slot];
        const m = meta(t.distance);
        return (
          <Card key={slot} interactive asChild>
            <button onClick={() => open(slot)} className="flex items-center gap-4 px-card py-4 text-left">
              <MedalBadge size="sm">{m.badge}</MedalBadge>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">{SLOTS[slot].label}</p>
                <p className="text-subheading tabular-nums">{formatRaceTime(t.seconds)} - {m.label}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </button>
          </Card>
        );
      })}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent variant="sheet">
          <DialogTitle className="text-heading">
            What's your estimated <span className="text-run">current</span> race time?
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Choose a time reflective of your current fitness level - don't use an out of date PB or goal time!
          </DialogDescription>
          <div className="flex gap-2">
            {editing && SLOTS[editing].options.map((d) => (
              <Chip key={d} active={distance === d} onClick={() => setDistance(d)}>{meta(d).label}</Chip>
            ))}
          </div>
          <p className="text-center font-medium">
            I can currently run a <span className="text-run">{meta(distance).label}</span> in {formatRaceTime(seconds)}
          </p>
          <div className="flex items-start justify-center gap-2">
            <TimeField label="h" value={hms[0]} max={9}  onChange={(n) => setHms([n, hms[1], hms[2]])} />
            <span className="pt-3 text-metric">:</span>
            <TimeField label="m" value={hms[1]} max={59} onChange={(n) => setHms([hms[0], n, hms[2]])} />
            <span className="pt-3 text-metric">:</span>
            <TimeField label="s" value={hms[2]} max={59} onChange={(n) => setHms([hms[0], hms[1], n])} />
          </div>
          <Button
            size="lg"
            disabled={seconds < 60}
            onClick={() => { if (editing) times.setTime(editing, { distance, seconds }); setEditing(null); }}
          >
            Save
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
