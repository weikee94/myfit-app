import { useState } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/state";
import { startStravaAuth } from "@/api/strava";
import { useDisconnectStrava, useStravaConnection, useSyncStrava } from "@/hooks/useStrava";

// Profile › Strava: connect, see the sync state, sync now, disconnect.
export default function StravaCard() {
  const { data: connection, isLoading } = useStravaConnection();
  const sync = useSyncStrava();
  const disconnect = useDisconnectStrava();
  const [confirming, setConfirming] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    setError(null);
    setConnecting(true);
    try { await startStravaAuth(); }                       // leaves the page for Strava's consent screen
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't start the Strava connection."); setConnecting(false); }
  };

  const runDisconnect = async (deleteActivities: boolean) => {
    setError(null);
    try { await disconnect.mutateAsync(deleteActivities); setConfirming(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't disconnect."); }
  };

  const busy = connection?.sync_state === "syncing" || sync.isPending;

  return (
    <Card>
      <CardHeader><CardTitle>Strava</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-stack">
        {isLoading ? (
          <div className="flex justify-center py-2"><Spinner /></div>
        ) : !connection ? (
          <>
            <p className="text-sm text-muted-foreground">
              Import your runs, rides and swims automatically. Garmin activities that sync to Strava come along too.
              MyFit only reads your activities.
            </p>
            <Button onClick={connect} disabled={connecting}>{connecting ? "Opening Strava…" : "Connect Strava"}</Button>
          </>
        ) : (
          <>
            <div>
              <p className="font-medium">{connection.display_name ?? "Strava athlete"}</p>
              <p className="text-sm text-muted-foreground">
                {busy
                  ? `Importing… ${connection.activities_count.toLocaleString()} activities so far`
                  : `${connection.activities_count.toLocaleString()} activities${connection.last_synced_at ? ` · latest ${formatDistanceToNow(parseISO(connection.last_synced_at), { addSuffix: true })}` : ""}`}
              </p>
            </div>
            {connection.sync_state === "paused" && <p className="text-sm text-warning">{connection.sync_message}</p>}
            {connection.sync_state === "error" && <p className="text-sm text-destructive">{connection.sync_message}</p>}
            {sync.error && <p className="text-sm text-destructive">{sync.error.message}</p>}
            <div className="flex flex-wrap gap-2">
              {connection.sync_state === "error" ? (
                <Button onClick={connect} disabled={connecting}>Reconnect</Button>
              ) : (
                <Button variant="outline" onClick={() => sync.mutate()} disabled={busy}>
                  {busy && <Spinner className="h-4 w-4" />} {busy ? "Syncing…" : "Sync now"}
                </Button>
              )}
              <Button variant="ghost" onClick={() => setConfirming(true)}>Disconnect</Button>
            </div>
          </>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <p className="text-xs text-muted-foreground">Powered by Strava</p>
      </CardContent>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent variant="sheet">
          <DialogTitle>Disconnect Strava?</DialogTitle>
          <DialogDescription>
            New activities will stop arriving. Strava asks apps to delete a user's Strava data once they revoke access,
            so removing the imported activities is recommended. Activities you logged by hand are never touched, and you
            can re-import everything by connecting again.
          </DialogDescription>
          <Button variant="destructive" size="lg" className="h-auto min-h-12 whitespace-normal py-3" disabled={disconnect.isPending} onClick={() => runDisconnect(true)}>
            Disconnect and remove activities
          </Button>
          <Button variant="outline" size="lg" className="h-auto min-h-12 whitespace-normal py-3" disabled={disconnect.isPending} onClick={() => runDisconnect(false)}>
            Disconnect, keep activities
          </Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
