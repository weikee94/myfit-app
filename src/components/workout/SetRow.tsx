import { Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SET_GRID } from "./setGrid";
import { cn } from "@/lib/utils";
import type { ActiveSet } from "@/store/workoutSessionStore";

interface Props {
  setNumber:       number;
  set:             ActiveSet;
  suggestedWeight?: number;
  targetReps?:     number;
  onChange:        (data: Partial<ActiveSet>) => void;
  editing?: boolean;
  onDelete:        () => void;
}

function NumInput({ value, placeholder, onChange, className }: {
  value?: number; placeholder?: string; onChange: (v: number | undefined) => void; className?: string;
}) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      value={value ?? ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
      className={cn("h-11 min-w-0 px-2 text-center tabular-nums", className)}
    />
  );
}

export default function SetRow({ setNumber, set, suggestedWeight, targetReps, onChange, onDelete, editing = false }: Props) {
  return (
    <div className={cn(SET_GRID, "items-center rounded-lg px-1 py-1.5 transition-colors", set.completed && "bg-muted/50")}>
      <span className="text-center text-sm font-medium text-muted-foreground">{setNumber}</span>

      <NumInput
        value={set.weight_kg}
        placeholder={suggestedWeight !== undefined ? String(suggestedWeight) : "kg"}
        onChange={(v) => onChange({ weight_kg: v })}
      />
      <NumInput
        value={set.actual_reps}
        placeholder={targetReps !== undefined ? String(targetReps) : "reps"}
        onChange={(v) => onChange({ actual_reps: v })}
      />
      <NumInput
        value={set.rpe}
        placeholder="RPE"
        onChange={(v) => onChange({ rpe: v })}
      />

      <Button
        size="icon"
        variant="ghost"
        aria-label={`切换第 ${setNumber} 组完成状态`} aria-pressed={set.completed}
        onClick={() => onChange({ completed: !set.completed })}
      >
        <Check className={cn("h-4 w-4", set.completed ? "text-success" : "text-muted-foreground")} />
      </Button>
      {editing && (
        <Button size="sm" variant="ghost" className="col-span-full h-11 justify-start text-destructive" onClick={onDelete} aria-label={`删除第 ${setNumber} 组`}>
          <Trash2 className="mr-2 h-4 w-4" /> 删除第 {setNumber} 组
        </Button>
      )}
    </div>
  );
}
