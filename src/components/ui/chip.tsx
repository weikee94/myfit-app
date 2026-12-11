import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { chipVariants } from "./variants";
import { cn } from "@/lib/utils";


export interface ChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof chipVariants> {}

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(({ className, active, ...props }, ref) => (
  <button ref={ref} type="button" aria-pressed={active ?? false} className={cn(chipVariants({ active }), className)} {...props} />
));
Chip.displayName = "Chip";

export { Chip };
