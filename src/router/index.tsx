import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import AuthGuard from "@/components/auth/AuthGuard";
import LoginPage from "@/pages/auth/LoginPage";
import AuthCallbackPage from "@/pages/auth/AuthCallbackPage";
import DashboardPage from "@/pages/DashboardPage";
import WorkoutLogPage from "@/pages/WorkoutLogPage";
import NewWorkoutPage from "@/pages/NewWorkoutPage";
import WorkoutDetailPage from "@/pages/WorkoutDetailPage";
import ExerciseLibraryPage from "@/pages/ExerciseLibraryPage";
import ExerciseDetailPage from "@/pages/ExerciseDetailPage";
import ProgressPage from "@/pages/ProgressPage";
import ProfilePage from "@/pages/ProfilePage";
import PlanPage from "@/pages/PlanPage";
import PlanWeekPage from "@/pages/PlanWeekPage";
import PlanNotesPage from "@/pages/PlanNotesPage";
import PlanWeekDetailPage from "@/pages/PlanWeekDetailPage";
import PlanOverviewPage from "@/pages/PlanOverviewPage";
import PlanManagePage from "@/pages/PlanManagePage";
import PlanSessionPage from "@/pages/PlanSessionPage";
import StravaCallbackPage from "@/pages/StravaCallbackPage";
import TodayPage from "@/pages/TodayPage";
import RunTrackerPage from "@/pages/RunTrackerPage";
import BenWorkoutsPage from "@/pages/BenWorkoutsPage";
import HansonsSchedulePage from "@/pages/HansonsSchedulePage";

export const router = createBrowserRouter([
  { path: "/login",          element: <LoginPage /> },
  { path: "/auth/callback",  element: <AuthCallbackPage /> },
  {
    element: <AuthGuard><AppLayout /></AuthGuard>,
    children: [
      { index: true, element: <Navigate to="/today" replace /> },
      { path: "/today",            element: <TodayPage /> },
      { path: "/run",              element: <RunTrackerPage /> },
      { path: "/dashboard",        element: <DashboardPage /> },
      { path: "/workouts",         element: <WorkoutLogPage /> },
      { path: "/workouts/new",     element: <NewWorkoutPage /> },
      { path: "/workouts/:id",     element: <WorkoutDetailPage /> },
      { path: "/exercises",        element: <ExerciseLibraryPage /> },
      { path: "/exercises/:id",    element: <ExerciseDetailPage /> },
      { path: "/progress",         element: <ProgressPage /> },
      { path: "/plan",             element: <PlanPage /> },
      { path: "/plan/notes",       element: <PlanNotesPage /> },
      { path: "/plan/overview",    element: <PlanOverviewPage /> },
      { path: "/plan/manage",      element: <PlanManagePage /> },
      { path: "/plan/week/:week",  element: <PlanWeekDetailPage /> },
      { path: "/plan/session/:id", element: <PlanSessionPage /> },
      { path: "/plan/ben",         element: <BenWorkoutsPage /> },
      { path: "/plan/hansons",     element: <HansonsSchedulePage /> },
      { path: "/plan/:week",       element: <PlanWeekPage /> },
      { path: "/profile",          element: <ProfilePage /> },
      { path: "/integrations/strava/callback", element: <StravaCallbackPage /> },
    ],
  },
]);
