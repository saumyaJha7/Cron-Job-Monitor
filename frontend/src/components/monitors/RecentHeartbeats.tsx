import { isPermanentError } from "../../lib/query-client";
import type { UseQueryResult } from "@tanstack/react-query";
import { Check } from "lucide-react";
import type { Heartbeat } from "../../types/monitor.types";
import { formatExactTimestamp, formatRelativeTime } from "../../utils/format";
import { Button } from "../ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Skeleton } from "../ui/skeleton";

function ReceiptTimeline({ entries }: { entries: Heartbeat[] }) {
  const timestamps = entries.map(entry => Date.parse(entry.receivedAt));
  const latest = timestamps[0];
  const oldest = timestamps[timestamps.length - 1];
  if (latest === oldest) return null;
  return (
    <figure className="mb-3 rounded-lg bg-muted px-3 py-3 text-xs text-muted-foreground">
      <figcaption>Recorded signals from oldest to newest</figcaption>
      <div aria-hidden="true" className="relative mx-1 mt-2 h-6">
        {entries.map(({ _id }, i) => (
          <span key={_id} className="absolute h-full w-0.5 rounded bg-primary"
            style={{ left: `${100 * (timestamps[i] - oldest) / (latest - oldest)}%` }} />
        ))}
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-2">
        <span>{formatExactTimestamp(entries[entries.length - 1].receivedAt)}</span>
        <span>{formatExactTimestamp(entries[0].receivedAt)}</span>
      </div>
    </figure>
  );
}

export function RecentHeartbeats({ history }: { history: UseQueryResult<Heartbeat[]> }) {
  const stale = history.isRefetchError && !isPermanentError(history.error);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Heartbeats</CardTitle>
        <CardDescription>Latest 50 received heartbeats</CardDescription>
        {stale && <p className="text-xs text-destructive">Refresh failed. History may be stale.</p>}
      </CardHeader>
      <CardContent className="text-sm">
        {history.isPending ? (
          <div role="status" className="space-y-3 py-3">
            <span className="sr-only">Loading heartbeats</span>
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : history.isError && (!history.data || !stale) ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p role="alert">Unable to load heartbeat history.</p>
            <Button
              variant="outline"
              disabled={history.isFetching}
              onClick={() => void history.refetch()}
            >
              {history.isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        ) : history.data.length === 0 ? (
          <p className="py-3 text-muted-foreground">No heartbeats received yet.</p>
        ) : (
          <>
          <ReceiptTimeline entries={history.data} />
          <ul aria-label="Received heartbeats" tabIndex={0} className="max-h-96 overflow-y-auto divide-y divide-border pr-2">
            {history.data.map(({ _id, receivedAt }) => (
              <li key={_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <time dateTime={receivedAt}>{formatExactTimestamp(receivedAt)}</time>
                  <p className="mt-1 text-xs text-muted-foreground">{formatRelativeTime(receivedAt)}</p>
                </div>
                <span className="health healthy">
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Received
                </span>
              </li>
            ))}
          </ul>
          </>
        )}
        <p className="mt-2 border-t border-border pt-3 text-xs text-muted-foreground">
          Heartbeat history is retained for 30 days.
        </p>
      </CardContent>
    </Card>
  );
}
