import { MONITOR_REFETCH_INTERVAL_MS } from "../hooks/useMonitors";

interface SyncStatusProps {
  updatedAt: number;
  failed: boolean;
  paused: boolean;
}

export function SyncStatus({ updatedAt, failed, paused }: SyncStatusProps) {
  const date = new Date(updatedAt);
  return (
    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
      <span>Auto-refresh · Every {MONITOR_REFETCH_INTERVAL_MS / 1000}s</span>
      {updatedAt > 0 && (
        <span>Last updated at <time dateTime={date.toISOString()}>{date.toLocaleTimeString()}</time></span>
      )}
      {(paused || failed) && (
        <span className="text-destructive">
          {paused ? "Sync paused while offline." : "Refresh failed. Data may be stale."}
        </span>
      )}
    </p>
  );
}
