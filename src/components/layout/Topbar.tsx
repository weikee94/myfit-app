import { NavLink } from "react-router-dom";
import ThemeToggle from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./navItems";

// Brand + (desktop) navigation. Each page names itself with its own <PageHeader>.
export default function Topbar() {
  return (
    <header className="sticky top-0 z-topbar border-b bg-background/95 pt-safe-top backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-topbar items-center justify-between gap-2 px-gutter">
        <span className="text-subheading tracking-tight">MyFit</span>
        {/* Desktop nav — BottomNav takes over below md. Labels appear from lg to avoid overflow at md. */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              title={label}
              aria-label={label}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                  isActive ? "bg-accent font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span className="hidden lg:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
        <ThemeToggle className="shrink-0" />
      </div>
    </header>
  );
}
