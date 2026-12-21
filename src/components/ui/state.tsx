import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn("h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent", className)}
    />
  );
}

/** Centered spinner for a page or section that is still loading. */
export function LoadingState({ label }: { label?: string }) {
  return (
    <div className="flex justify-center py-12">
      <Spinner label={label} />
    </div>
  );
}

/** "Nothing here" / "not found" message, optionally with a call-to-action underneath. */
export function EmptyState({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-stack px-card py-10 text-center text-sm text-muted-foreground md:py-12", className)}>
      <div>{children}</div>
      {action}
    </div>
  );
}
