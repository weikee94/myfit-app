import type { ReactNode } from "react";

/**
 * Buttons that stay pinned above the tab bar while the page scrolls, then settle at the end of
 * the content. Sticky (not fixed) so the page needs no bottom padding of its own.
 */
export default function FloatingActions({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-fab z-floating flex flex-col gap-2">{children}</div>;
}
