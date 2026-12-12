import { cn } from "@/lib/utils";

/**
 * Placeholder for content that is still loading. Give it the exact size of what will replace it
 * (same height / aspect ratio) so the page does not move when the data arrives.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-muted motion-reduce:animate-none", className)} />;
}
