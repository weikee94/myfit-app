import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Chip } from "@/components/ui/chip";
import type { ExerciseCategory } from "@/types/exercise";

const CATEGORIES: { value: ExerciseCategory | "all"; label: string }[] = [
  { value: "all",      label: "All"      },
  { value: "strength", label: "Strength" },
  { value: "swim",     label: "Swim"     },
  { value: "bike",     label: "Bike"     },
  { value: "run",      label: "Run"      },
];

interface Props {
  category: ExerciseCategory | "all";
  onCategory: (cat: ExerciseCategory | "all") => void;
  search: string;
  onSearch: (q: string) => void;
}

export default function ExerciseFilterBar({ category, onCategory, search, onSearch }: Props) {
  return (
    <div className="flex flex-col gap-stack">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search exercises…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="pl-9"
        />
      </div>
      <div className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
        {CATEGORIES.map(({ value, label }) => (
          <Chip key={value} active={category === value} onClick={() => onCategory(value)}>{label}</Chip>
        ))}
      </div>
    </div>
  );
}
