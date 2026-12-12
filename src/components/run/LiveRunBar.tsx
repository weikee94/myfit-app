import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import FloatingActions from "@/components/layout/FloatingActions";
import { formatElapsed } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { useLiveRun } from "@/store/liveRunStore";

// The "now playing" bar for a GPS run in progress (Spotify pattern): a dark pill pinned above the tab
// bar with the run's name, clock and distance. The one coloured thing is the round control, which is
// the same live green as the rest of the live-run UI. Tapping the text returns to the tracker.
export default function LiveRunBar() {
  const status    = useLiveRun((s) => s.status);
  const title     = useLiveRun((s) => s.title);
  const distanceM = useLiveRun((s) => s.distanceM);
  const pause     = useLiveRun((s) => s.pause);
  const resume    = useLiveRun((s) => s.resume);
  const elapsedSec = useLiveRun((s) => s.elapsedSec);

  // Tick the clock while running (the store only changes when GPS moves).
  const [, setTick] = useState(0);
  useEffect(() => {
    if (status !== "running") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  if (status === "idle") return null;
  const running = status === "running";

  return (
    <FloatingActions>
      <div className="flex items-center gap-3 rounded-full bg-primary py-1.5 pl-card pr-1.5 text-primary-foreground shadow-float">
        <Link to="/run" className="press flex min-w-0 flex-1 items-center gap-3">
          <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", running ? "animate-pulse bg-live" : "bg-paused")} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-button">{title}</span>
            <span className="block text-xs tabular-nums text-primary-foreground/70">
              {running ? "" : "Paused · "}{formatElapsed(elapsedSec())} · {(distanceM / 1000).toFixed(2)} km
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={running ? pause : resume}
          aria-label={running ? "Pause run" : "Resume run"}
          className="press-sm flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-live text-live-foreground"
        >
          {running ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
        </button>
      </div>
    </FloatingActions>
  );
}
