import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Root of every page: its sections are spaced by the section-gap token. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-section", className)}>{children}</div>;
}

interface PageHeaderProps {
  title?:    ReactNode;
  subtitle?: ReactNode;
  /** Shows a back arrow that calls this. */
  onBack?:   () => void;
  /** Icon buttons / badges at the right edge. */
  actions?:  ReactNode;
  className?: string;
}

/** The title row every page starts with (the top bar only carries the brand and navigation). */
export function PageHeader({ title, subtitle, onBack, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("flex min-h-11 items-center gap-2", className)}>
      {onBack && (
        <Button variant="ghost" size="icon" className="-ml-2 shrink-0" onClick={onBack} aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
      )}
      <div className="min-w-0 flex-1">
        {title && <h1 className="break-words text-title">{title}</h1>}
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}
