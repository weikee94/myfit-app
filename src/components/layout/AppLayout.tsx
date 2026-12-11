import { Outlet, ScrollRestoration } from "react-router-dom";
import Topbar from "./Topbar";
import BottomNav from "./BottomNav";
import { useAutoSyncStrava } from "@/hooks/useStrava";

export default function AppLayout() {
  useAutoSyncStrava();
  return (
    <div className="flex min-h-dvh flex-col">
      <Topbar />
      {/* No overflow here: sticky children (FloatingActions) must scroll with the window. */}
      <main className="flex-1 pb-nav-clear">
        <div className="mx-auto max-w-page px-gutter py-page-y">
          <Outlet />
        </div>
      </main>
      <BottomNav />
      <ScrollRestoration />
    </div>
  );
}
