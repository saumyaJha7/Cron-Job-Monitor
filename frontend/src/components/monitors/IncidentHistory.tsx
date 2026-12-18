import type { UseQueryResult } from "@tanstack/react-query";
import type { Incident } from "../../types/monitor.types";
import { formatExactTimestamp } from "../../utils/format";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";

function detectedDuration({ startedAt, resolvedAt }: Incident) {
  const end = resolvedAt ? Date.parse(resolvedAt) : Date.now();
  const seconds = Math.max(0, Math.floor((end - Date.parse(startedAt)) / 1000));
  const parts = [
    [Math.floor(seconds / 86400), "d"],
    [Math.floor(seconds / 3600) % 24, "h"],
    [Math.floor(seconds / 60) % 60, "m"],
    [seconds % 60, "s"],
  ];
  return parts.filter(([value]) => value).map(([n, unit]) => `${n}${unit}`).join(" ") || "0s";
}

export function IncidentHistory({ history }: { history: UseQueryResult<Incident[]> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Incident History</CardTitle>
        <CardDescription>Latest 50 detected incidents.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        {history.isPending ? (
          <div role="status">
            <span className="sr-only">Loading incidents</span>
            <Skeleton className="h-20 w-full" />
          </div>
        ) : history.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p role="alert">Unable to load incident history.</p>
            <Button variant="outline" disabled={history.isFetching}
              onClick={() => void history.refetch()}>
              {history.isFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        ) : history.data.length === 0 ? (
          <p className="py-3 text-muted-foreground">No incidents recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.data.map((incident) => (
              <li key={incident._id} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {incident.resolvedAt ? (
                    <span className="rounded bg-emerald-500/10 px-2 py-1 text-emerald-700 dark:text-emerald-400">Resolved</span>
                  ) : (
                    <span className="rounded bg-red-500/10 px-2 py-1 text-red-700 dark:text-red-400">Ongoing</span>
                  )}
                  <span>Detected downtime · {detectedDuration(incident)}</span>
                </div>
                <dl className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Started at</dt>
                    <dd><time dateTime={incident.startedAt}>{formatExactTimestamp(incident.startedAt)}</time></dd>
                  </div>
                  {incident.resolvedAt && (
                    <div>
                      <dt className="text-muted-foreground">Resolved at</dt>
                      <dd><time dateTime={incident.resolvedAt}>{formatExactTimestamp(incident.resolvedAt)}</time></dd>
                    </div>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 border-t border-border pt-3 text-xs text-muted-foreground">
          Incidents are retained until you delete this monitor. Refresh to update durations.
        </p>
      </CardContent>
    </Card>
  );
}
