import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import ExerciseCard from "@/components/exercise/ExerciseCard";
import ExerciseFilterBar from "@/components/exercise/ExerciseFilterBar";
import { useExercises } from "@/hooks/useExercises";
import type { ExerciseCategory } from "@/types/exercise";

const PAGE_SIZE = 50;

export default function ExerciseLibraryPage() {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [search, setSearch]     = useState("");
  const [limit, setLimit]       = useState(PAGE_SIZE);
  const { data: exercises = [], isLoading } = useExercises(category === "all" ? undefined : category);

  const filtered = exercises.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.muscle_groups.some((m) => m.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Page>
      <PageHeader title="Exercise Library" />
      <ExerciseFilterBar
        category={category}
        onCategory={(c) => { setCategory(c); setLimit(PAGE_SIZE); }}
        search={search}
        onSearch={(q) => { setSearch(q); setLimit(PAGE_SIZE); }}
      />

      {isLoading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState>No exercises found.</EmptyState>
      ) : (
        <div className="flex flex-col gap-stack">
          {filtered.slice(0, limit).map((ex) => (
            <ExerciseCard key={ex.id} exercise={ex} showBenefit />
          ))}
          {filtered.length > limit && (
            <Button variant="outline" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
              Show more ({filtered.length - limit} left)
            </Button>
          )}
        </div>
      )}
    </Page>
  );
}
