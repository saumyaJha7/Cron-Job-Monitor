import type { UseQueryResult } from "@tanstack/react-query";
import { Check } from "lucide-react";
import type { Heartbeat } from "../../types/monitor.types";
import { formatExactTimestamp } from "../../utils/format";
import { Button } from "../ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Skeleton } from "../ui/skeleton";

export function RecentHeartbeats({ history }: { history: UseQueryResult<Heartbeat[]> }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Heartbeats</CardTitle>
        <CardDescription>Latest 50 received heartbeats</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">
        {history.isPending ? (
          <div role="status" className="space-y-3 py-3">
            <span className="sr-only">Loading heartbeats</span>
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
          </div>
        ) : history.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p role="alert">Unable to load heartbeat history.</p>
            <Button
              variant="outline"
              disabled={history.isFetching}
              onClick={() => void history.refetch()}
            >
              {history.isFetching ? "Retrying..." : "Retry"}
            </Button>
          </div>
        ) : history.data.length === 0 ? (
          <p className="py-3 text-muted-foreground">No heartbeats received yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.data.map(({ _id, receivedAt }) => (
              <li key={_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <time dateTime={receivedAt}>{formatExactTimestamp(receivedAt)}</time>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Received
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 border-t border-border pt-3 text-xs text-muted-foreground">
          Heartbeat history is retained for 30 days.
        </p>
      </CardContent>
    </Card>
  );
}
