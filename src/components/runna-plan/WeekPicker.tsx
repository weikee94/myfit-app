import { ChevronDown } from "lucide-react";

interface Props {
  value:    number;
  total:    number;
  onChange: (week: number) => void;
  /** "Week 3/17" instead of "Week 3". */
  showTotal?: boolean;
}

// The "Week 3 ▾" headline select used at the top of Today and the week detail page.
export default function WeekPicker({ value, total, onChange, showTotal }: Props) {
  return (
    <label className="relative flex min-h-11 items-center md:min-h-0">
      <span className="sr-only">Week</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 appearance-none bg-transparent pr-7 text-title focus:outline-none md:min-h-0"
      >
        {Array.from({ length: total }, (_, i) => i + 1).map((w) => (
          <option key={w} value={w}>Week {w}{showTotal && `/${total}`}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-0 h-5 w-5" />
    </label>
  );
}
