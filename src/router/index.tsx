import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Spinner } from "@/components/ui/state";
import AuthGuard from "@/components/auth/AuthGuard";
import LoginPage from "@/pages/auth/LoginPage";
import AuthCallbackPage from "@/pages/auth/AuthCallbackPage";
import TodayPage from "@/pages/TodayPage";
// Eager on purpose: starting a run happens outdoors, where a lazy chunk could fail to download.
import PlanSessionPage from "@/pages/PlanSessionPage";
import RunTrackerPage from "@/pages/RunTrackerPage";

// Pages other than Today are loaded when first opened, which keeps the first download small. The router
// waits for the chunk before switching, so the old page stays up (no blank flash) until the new one is ready.
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default });

export const router = createBrowserRouter([
  { path: "/login",          element: <LoginPage /> },
  { path: "/auth/callback",  element: <AuthCallbackPage /> },
  {
    element: <AuthGuard><AppLayout /></AuthGuard>,
    // Shown only when the very first page opened is a lazy one (e.g. a reload on /dashboard).
    HydrateFallback: () => <div className="flex min-h-dvh items-center justify-center"><Spinner className="h-8 w-8" /></div>,
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      { path: "/today",            element: <TodayPage /> },
      { path: "/run",              element: <RunTrackerPage /> },
      { path: "/dashboard",        lazy: page(() => import("@/pages/DashboardPage")) },
      { path: "/workouts",         lazy: page(() => import("@/pages/WorkoutLogPage")) },
      { path: "/workouts/new",     lazy: page(() => import("@/pages/NewWorkoutPage")) },
      { path: "/workouts/:id",     lazy: page(() => import("@/pages/WorkoutDetailPage")) },
      { path: "/exercises",        lazy: page(() => import("@/pages/ExerciseLibraryPage")) },
      { path: "/exercises/:id",    lazy: page(() => import("@/pages/ExerciseDetailPage")) },
      { path: "/progress",         lazy: page(() => import("@/pages/ProgressPage")) },
      { path: "/plan",             lazy: page(() => import("@/pages/PlanPage")) },
      { path: "/plan/notes",       lazy: page(() => import("@/pages/PlanNotesPage")) },
      { path: "/plan/overview",    lazy: page(() => import("@/pages/PlanOverviewPage")) },
      { path: "/plan/manage",      lazy: page(() => import("@/pages/PlanManagePage")) },
      { path: "/plan/week/:week",  lazy: page(() => import("@/pages/PlanWeekDetailPage")) },
      { path: "/plan/session/:id", element: <PlanSessionPage /> },
      { path: "/plan/ben",         lazy: page(() => import("@/pages/BenWorkoutsPage")) },
      { path: "/plan/hansons",     lazy: page(() => import("@/pages/HansonsSchedulePage")) },
      { path: "/plan/:week",       lazy: page(() => import("@/pages/PlanWeekPage")) },
      { path: "/profile",          lazy: page(() => import("@/pages/ProfilePage")) },
      { path: "/integrations/strava/callback", lazy: page(() => import("@/pages/StravaCallbackPage")) },
    ],
  },
]);
