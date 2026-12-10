import { create } from "zustand";
import { persist } from "zustand/middleware";
import { RUNNA_PLAN_META } from "@/data/plans/runnaMain";

export type RaceDistance = "5k" | "10k" | "half" | "marathon";

export const RACE_DISTANCES: { id: RaceDistance; label: string; badge: string; km: number }[] = [
  { id: "5k",       label: "5k",            badge: "5K",   km: 5 },
  { id: "10k",      label: "10k",           badge: "10K",  km: 10 },
  { id: "half",     label: "Half Marathon", badge: "21.1", km: 21.0975 },
  { id: "marathon", label: "Marathon",      badge: "42.2", km: 42.195 },
];

export interface RaceTime { distance: RaceDistance; seconds: number }

interface RaceTimesState {
  short: RaceTime;   // 5k or 10k
  long:  RaceTime;   // half or full marathon
  setTime: (slot: "short" | "long", time: RaceTime) => void;
}

function parse(t: string): number {
  return t.split(":").map(Number).reduce((acc, n) => acc * 60 + n, 0);
}

const [shortSeed, longSeed] = RUNNA_PLAN_META.raceTimes;

// Current race times (Runna's "Current race times"), per browser. They drive the race estimate and paces.
export const useRaceTimes = create<RaceTimesState>()(
  persist(
    (set) => ({
      short: { distance: shortSeed.km === 5 ? "5k" : "10k", seconds: parse(shortSeed.time) },
      long:  { distance: longSeed.km > 30 ? "marathon" : "half", seconds: parse(longSeed.time) },
      setTime: (slot, time) => set({ [slot]: time } as Pick<RaceTimesState, "short" | "long">),
    }),
    { name: "myfit-race-times" }
  )
);

export function raceKm(d: RaceDistance): number {
  return RACE_DISTANCES.find((r) => r.id === d)!.km;
}
