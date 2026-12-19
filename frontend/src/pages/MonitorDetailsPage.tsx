import { SyncStatus } from "../components/SyncStatus";
import { isPermanentError } from "../lib/query-client";
import type { Monitor } from "../types/monitor.types";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ApiError } from "../api/monitor.api";
import { RefreshButton } from "../components/RefreshButton";
import { AppHeader } from "../components/layout/AppHeader";
import { DeleteMonitorDialog } from "../components/monitors/DeleteMonitorDialog";
import { EditMonitorDialog } from "../components/monitors/EditMonitorDialog";
import { HeartbeatUrl } from "../components/monitors/HeartbeatUrl";
import { MonitorStatus } from "../components/monitors/MonitorStatus";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { IncidentHistory } from "../components/monitors/IncidentHistory";
import { RecentHeartbeats } from "../components/monitors/RecentHeartbeats";
import { monitorKeys, useHeartbeatHistory, useIncidentHistory, useMonitor } from "../hooks/useMonitors";
import {
  formatDuration,
  formatExactTimestamp,
  formatRelativeTime,
} from "../utils/format";

export function MonitorDetailsPage() {
  const { id } = useParams<{ id: string }>();
  return <MonitorWorkspace key={id} id={id} />;
}

function MonitorWorkspace({ id }: { id: string | undefined }) {
  const navigate = useNavigate();
  const { data: monitor, dataUpdatedAt, isPaused, isPending: isLoading, isError, error, refetch, isFetching } =
    useMonitor(id);
  const historyId = isPermanentError(error) ? undefined : id;
  const history = useHeartbeatHistory(historyId);
  const incidents = useIncidentHistory(historyId);
  const queryClient = useQueryClient();
  const refresh = () => {
    // Refresh the list on return without caching the secret-bearing detail there.
    void queryClient.invalidateQueries({ queryKey: monitorKeys.all, exact: true, refetchType: "none" });
    const options = { cancelRefetch: false };
    return Promise.all([refetch(options), history.refetch(options), incidents.refetch(options)]);
  };

  const [editingMonitor, setEditingMonitor] = useState<Monitor | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);


  const isNotFound =
    error instanceof ApiError &&
    (error.status === 404 || error.status === 400);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main id="workspace" className="workspace space-y-5 py-6">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground no-underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to monitors</span>
          </Link>
        </div>

        {isLoading ? (
          <MonitorDetailsSkeleton />
        ) : isNotFound ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <AlertCircle
                className="h-8 w-8 text-muted-foreground"
                aria-hidden="true"
              />
              <h1 className="mt-3 text-lg font-semibold text-foreground">
                Monitor not found
              </h1>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                This monitor does not exist or you do not have permission to
                access it.
              </p>
              <Button
                variant="outline"
                className="mt-5"
                onClick={() => navigate("/dashboard")}
              >
                Back to dashboard
              </Button>
            </CardContent>
          </Card>
        ) : isError && (!monitor || (error instanceof ApiError && [401, 403].includes(error.status))) ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <AlertCircle
                className="h-8 w-8 text-destructive"
                aria-hidden="true"
              />
              <h1 className="mt-3 text-base font-semibold text-foreground">
                Unable to load monitor
              </h1>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {error instanceof ApiError
                  ? error.message
                  : "Something went wrong while loading this monitor."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  variant="outline"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>{isFetching ? "Retrying…" : "Retry"}</span>
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => navigate("/dashboard")}
                >
                  Back to dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : monitor ? (
          <>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground wrap-break-word">
                    {monitor.name}
                  </h1>
                  <span role="status" aria-atomic="true"><span className="sr-only">Monitor status </span><MonitorStatus status={monitor.status} /></span>
                </div>
                {monitor.desc && (
                  <p className="text-sm text-muted-foreground wrap-break-word">
                    {monitor.desc}
                  </p>
                )}
                <SyncStatus updatedAt={dataUpdatedAt} failed={isError} paused={isPaused} />
              </div>

              <div className="detail-actions flex flex-wrap items-center gap-2 lg:shrink-0">
                <RefreshButton onRefresh={refresh} />
                <Button variant="outline" onClick={() => setEditingMonitor(monitor)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Monitor</span>
                </Button>
                <Button
                  variant="outline"
                  className="text-destructive"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border text-sm lg:grid-cols-[1fr_1fr_1.5fr_1.5fr]">
              {[
                ["Expected interval", formatDuration(monitor.interval)],
                ["Grace period", formatDuration(monitor.gracePeriod)],
                ["Last heartbeat", monitor.lastPingedAt ? formatRelativeTime(monitor.lastPingedAt) : "Never"],
                ["Status last changed", monitor.statusChangedAt ? formatExactTimestamp(monitor.statusChangedAt) : "—"],
              ].map(([name, value]) => (
                <div key={name} className="bg-card p-3 sm:p-4">
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="mt-2 font-semibold">{value}</dd>
                  {name === "Last heartbeat" && monitor.lastPingedAt &&
                    <dd className="mt-1 text-xs text-muted-foreground">{formatExactTimestamp(monitor.lastPingedAt)}</dd>}
                </div>
              ))}
            </dl>

            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
              <RecentHeartbeats history={history} />
              <IncidentHistory history={incidents} />
            </div>
            <HeartbeatUrl key={monitor._id} url={monitor.heartbeatUrl} />
            <p className="text-xs text-muted-foreground">
              Email preference · {(monitor.notificationsEnabled ?? true) ? "On" : "Off"}
              <br />
              Created {formatExactTimestamp(monitor.createdAt)}
              {" · "}Monitor last updated {formatExactTimestamp(monitor.updatedAt)}
            </p>

            <EditMonitorDialog
              monitor={editingMonitor}
              open={Boolean(editingMonitor)}
              onOpenChange={(open) => { if (!open) setEditingMonitor(null); }}
            />

            <DeleteMonitorDialog
              monitor={monitor}
              open={deleteOpen}
              onOpenChange={setDeleteOpen}
              onDeleted={() => navigate("/dashboard", { replace: true })}
            />
          </>
        ) : null}
      </main>
    </div>
  );
}

function MonitorDetailsSkeleton() {
  return (
    <div className="space-y-6">
      <span role="status" className="sr-only">Loading monitor…</span>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56 max-w-full" />
          <Skeleton className="h-4 w-56 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex justify-between py-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-9 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
