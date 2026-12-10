import { Sun, Activity, BookOpen, CalendarDays, TrendingUp, User } from "lucide-react";

// Shared by BottomNav (mobile) and Topbar (desktop). Home (/dashboard) is linked from Today.
export const NAV_ITEMS = [
  { to: "/today",     icon: Sun,             label: "Today"      },
  { to: "/plan",      icon: CalendarDays,    label: "Plan"       },
  { to: "/workouts",  icon: Activity,        label: "Activities" },
  { to: "/exercises", icon: BookOpen,        label: "Exercises"  },
  { to: "/progress",  icon: TrendingUp,      label: "Progress"   },
  { to: "/profile",   icon: User,            label: "Profile"    },
];
