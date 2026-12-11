import type { ReactNode } from "react";

/** Horizontally scrolling strip of medals, bleeding to the screen edges. */
export function MedalRow({ children }: { children: ReactNode }) {
  return <div className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">{children}</div>;
}

/** One medal with its caption lines underneath. */
export function MedalItem({ children }: { children: ReactNode }) {
  return <div className="flex w-medal min-w-medal shrink-0 flex-col items-center gap-1 text-center">{children}</div>;
}
