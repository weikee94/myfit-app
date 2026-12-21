import { Children, Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionProps {
  title?:    ReactNode;
  /** One line under the heading. */
  description?: ReactNode;
  /** Makes the heading a link with a chevron. */
  to?:       string;
  /** Controls at the right of the heading. */
  action?:   ReactNode;
  children?: ReactNode;
  className?: string;
}

/** A titled block of content: heading, then its children one stack-gap apart. */
export function Section({ title, description, to, action, children, className }: SectionProps) {
  const heading = title ? <h2 className="text-heading">{title}</h2> : null;
  return (
    <section className={cn("flex flex-col gap-stack", className)}>
      {heading && (
        <div className="flex items-center justify-between gap-2">
          {to ? (
            <Link to={to} className="flex min-h-11 flex-1 items-center justify-between rounded-md hover:opacity-80 md:min-h-0">
              {heading}
              <ChevronRight className="h-6 w-6 text-muted-foreground" />
            </Link>
          ) : heading}
          {action}
        </div>
      )}
      {description && <p className="-mt-1 text-sm text-muted-foreground md:text-base">{description}</p>}
      {children}
    </section>
  );
}

/** Sections separated by full-bleed grey bands (Progress, Activities › Performance). */
export function SectionStack({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col">
      {Children.toArray(children).map((child, i) => (
        <Fragment key={i}>
          {i > 0 && <div className="-mx-gutter my-band h-2 bg-muted" aria-hidden />}
          {child}
        </Fragment>
      ))}
    </div>
  );
}
