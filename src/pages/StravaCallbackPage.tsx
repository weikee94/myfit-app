import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/state";
import { Page, PageHeader } from "@/components/layout/Page";
import { useConnectStrava, useStravaConnection } from "@/hooks/useStrava";

// Strava sends the browser back here with ?code&scope&state (or ?error=access_denied).
export default function StravaCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const connect = useConnectStrava();
  const { data: connection } = useStravaConnection();
  const started = useRef(false);                 // the code is single-use: never exchange it twice (StrictMode)
  const [failure, setFailure] = useState<string | null>(null);

  // The code is single-use: read it once, then take it out of the address bar so a refresh cannot resubmit it.
  const [auth] = useState(() => ({ code: params.get("code"), state: params.get("state"), scope: params.get("scope"), denied: params.get("error") }));
  const { code, state, scope, denied } = auth;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    navigate("/integrations/strava/callback", { replace: true });
    if (denied || !code || !state) {
      setFailure(denied ? "You chose not to connect Strava." : "Strava didn't send back an authorization code.");
      return;
    }
    // Promise callbacks (not mutate()'s per-call ones) so a StrictMode remount in development cannot drop them.
    connect.mutateAsync({ code, state, scope: scope ?? "" })
      .then(() => navigate("/profile", { replace: true }))
      .catch((e) => setFailure(e instanceof Error ? e.message : "Couldn't connect Strava."));
  }, [code, state, scope, denied, connect, navigate]);

  return (
    <Page>
      <PageHeader title="Connecting Strava" />
      {failure ? (
        <div className="flex flex-col items-start gap-stack">
          <p className="text-destructive">{failure}</p>
          <Button variant="outline" onClick={() => navigate("/profile", { replace: true })}>Back to profile</Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-stack py-12 text-center text-muted-foreground">
          <Spinner className="h-8 w-8" />
          <p>Importing your activities{connection ? ` — ${connection.activities_count.toLocaleString()} so far` : "…"}</p>
          <p className="text-sm">Keep this page open until it finishes.</p>
        </div>
      )}
    </Page>
  );
}
