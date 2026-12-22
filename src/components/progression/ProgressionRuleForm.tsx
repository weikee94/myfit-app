import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProgressionRule, useUpsertProgressionRule } from "@/hooks/useProgression";

// Limits follow the column types of progression_rules.
const whole = z.number({ error: "Required" }).int("Whole number").min(1, "At least 1").max(100, "100 at most");
const schema = z.object({
  current_weight_kg:   z.number({ error: "Required" }).min(0, "0 or more").max(999, "999 at most"),
  target_sets:         whole,
  rep_range_min:       whole,
  rep_range_max:       whole,
  weight_increment_kg: z.number({ error: "Required" }).positive("More than 0").max(99, "99 at most"),
}).refine((v) => v.rep_range_max >= v.rep_range_min, { path: ["rep_range_max"], message: "Not below min reps" });
type FormData = z.infer<typeof schema>;

const FIELDS: { name: keyof FormData; label: string; step: string }[] = [
  { name: "current_weight_kg",   label: "Starting weight (kg)", step: "0.25" },
  { name: "target_sets",         label: "Sets",                 step: "1" },
  { name: "rep_range_min",       label: "Min reps",             step: "1" },
  { name: "rep_range_max",       label: "Max reps",             step: "1" },
  { name: "weight_increment_kg", label: "Add per step (kg)",    step: "0.25" },
];

/** Creates or edits the user's progression rule for one exercise. Without a rule there is no weight suggestion. */
export default function ProgressionRuleForm({ userId, exerciseId }: { userId: string; exerciseId: string }) {
  const { data: rule, isLoading, isError } = useProgressionRule(userId, exerciseId);
  const save = useUpsertProgressionRule();
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  if (isLoading || isError) return null;

  const edit = () => {
    save.reset();
    reset({
      current_weight_kg:   rule?.current_weight_kg ?? undefined,
      target_sets:         rule?.target_sets ?? 3,
      rep_range_min:       rule?.rep_range_min ?? 8,
      rep_range_max:       rule?.rep_range_max ?? 12,
      weight_increment_kg: rule?.weight_increment_kg ?? 2.5,
    });
    setOpen(true);
  };

  if (!open) {
    return (
      <Button variant="outline" onClick={edit}>
        {rule ? "Edit progression rule" : "Set up progression"}
      </Button>
    );
  }

  const onSubmit = (data: FormData) =>
    save.mutate(
      { ...data, user_id: userId, exercise_id: exerciseId, strategy: "double_progression" },
      { onSuccess: () => setOpen(false) },
    );

  return (
    <Card>
      <CardContent>
        <p className="eyebrow mb-1">Progression rule</p>
        <p className="mb-3 text-sm text-muted-foreground">
          When every set reaches max reps, the suggested weight goes up. Only sets you tick off count.
        </p>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-stack">
          <div className="grid grid-cols-2 gap-stack">
            {FIELDS.map((f) => (
              <div key={f.name} className="flex flex-col gap-1.5">
                <Label htmlFor={`rule-${f.name}`}>{f.label}</Label>
                <Input id={`rule-${f.name}`} type="number" inputMode="decimal" step={f.step}
                       {...register(f.name, { valueAsNumber: true })} />
                {errors[f.name] && <p className="text-xs text-destructive">{errors[f.name]?.message}</p>}
              </div>
            ))}
          </div>
          {save.isError && <p className="text-sm text-destructive">Couldn't save the rule. Try again.</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save rule"}</Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
