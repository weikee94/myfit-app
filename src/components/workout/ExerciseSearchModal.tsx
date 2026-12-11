import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, LoadingState } from "@/components/ui/state";
import ExerciseFilterBar from "@/components/exercise/ExerciseFilterBar";
import ExerciseCard from "@/components/exercise/ExerciseCard";
import { useExercises } from "@/hooks/useExercises";
import type { Exercise, ExerciseCategory } from "@/types/exercise";

const PAGE_SIZE = 50;

interface Props {
  open:     boolean;
  onClose:  () => void;
  onSelect: (exercise: Exercise) => void;
}

export default function ExerciseSearchModal({ open, onClose, onSelect }: Props) {
  const [category, setCategory] = useState<ExerciseCategory | "all">("all");
  const [search, setSearch]     = useState("");
  const [limit, setLimit]       = useState(PAGE_SIZE);
  const { data: exercises = [], isLoading } = useExercises(category === "all" ? undefined : category);

  const filtered = exercises.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.muscle_groups.some((m) => m.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent variant="sheet" className="flex flex-col">
        <DialogHeader>
          <DialogTitle>Add Exercise</DialogTitle>
          <DialogDescription className="sr-only">Search the exercise library and pick one to add</DialogDescription>
        </DialogHeader>
        <ExerciseFilterBar
          category={category}
          onCategory={(c) => { setCategory(c); setLimit(PAGE_SIZE); }}
          search={search}
          onSearch={(q) => { setSearch(q); setLimit(PAGE_SIZE); }}
        />
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <LoadingState />
          ) : filtered.length === 0 ? (
            <EmptyState>No exercises found.</EmptyState>
          ) : (
            <div className="flex flex-col gap-stack">
              {filtered.slice(0, limit).map((ex) => (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  compact
                  onClick={() => { onSelect(ex); onClose(); }}
                />
              ))}
              {filtered.length > limit && (
                <Button variant="outline" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                  Show more ({filtered.length - limit} left)
                </Button>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
