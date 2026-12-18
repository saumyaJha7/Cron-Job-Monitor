import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ApiError } from "../api/monitor.api";
import { AppHeader } from "../components/layout/AppHeader";
import { DeleteMonitorDialog } from "../components/monitors/DeleteMonitorDialog";
import { EditMonitorDialog } from "../components/monitors/EditMonitorDialog";
import { HeartbeatUrl } from "../components/monitors/HeartbeatUrl";
import { MonitorStatus } from "../components/monitors/MonitorStatus";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { IncidentHistory } from "../components/monitors/IncidentHistory";
import { RecentHeartbeats } from "../components/monitors/RecentHeartbeats";
import { useHeartbeatHistory, useIncidentHistory, useMonitor } from "../hooks/useMonitors";
import {
  formatDuration,
  formatExactTimestamp,
  formatRelativeTime,
} from "../utils/format";

export function MonitorDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: monitor, isLoading, isError, error, refetch, isFetching } =
    useMonitor(id);
  const history = useHeartbeatHistory(id);
  const incidents = useIncidentHistory(id);
  const refreshing = isFetching || history.isFetching || incidents.isFetching;
  const refresh = () => {
    void Promise.all([refetch(), history.refetch(), incidents.refetch()]);
  };

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const {
    copied: curlCopied,
    copyError: curlCopyError,
    copy: copyCurl,
  } = useCopyToClipboard();

  const isNotFound =
    error instanceof ApiError &&
    (error.status === 404 || error.status === 400);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground no-underline"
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
                  <span>{isFetching ? "Retrying..." : "Retry"}</span>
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
            {isError && (
              <p role="alert" className="text-sm text-destructive">
                Monitor details could not be refreshed. Showing the previous values.
              </p>
            )}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground wrap-break-word">
                    {monitor.name}
                  </h1>
                  <MonitorStatus status={monitor.status} />
                </div>
                {monitor.desc && (
                  <p className="text-sm text-muted-foreground wrap-break-word">
                    {monitor.desc}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  disabled={refreshing}
                  onClick={refresh}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
                </Button>
                <Button variant="outline" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Monitor</span>
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              </div>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Monitor Configuration</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y divide-border text-sm">
                  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                    <dt className="text-muted-foreground">Expected interval</dt>
                    <dd className="font-medium text-foreground">
                      {formatDuration(monitor.interval)}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                    <dt className="text-muted-foreground">Grace period</dt>
                    <dd className="font-medium text-foreground">
                      {formatDuration(monitor.gracePeriod)}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                    <dt className="text-muted-foreground">Last heartbeat</dt>
                    <dd className="font-medium text-foreground">
                      {monitor.lastPingedAt ? (
                        <span>
                          {formatRelativeTime(monitor.lastPingedAt)}{" "}
                          <span className="font-normal text-muted-foreground">
                            ({formatExactTimestamp(monitor.lastPingedAt)})
                          </span>
                        </span>
                      ) : (
                        "Never"
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                    <dt className="text-muted-foreground">Created at</dt>
                    <dd className="font-medium text-foreground">
                      {formatExactTimestamp(monitor.createdAt)}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                    <dt className="text-muted-foreground">Updated at</dt>
                    <dd className="font-medium text-foreground">
                      {formatExactTimestamp(monitor.updatedAt)}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Heartbeat URL</CardTitle>
                <CardDescription>
                  Unique endpoint identifier assigned to this monitor.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <HeartbeatUrl url={monitor.heartbeatUrl} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Integrate your cron job</CardTitle>
                <CardDescription>
                  Send a POST request to your heartbeat URL after your scheduled
                  job completes successfully.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Basic cURL command
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                    <pre className="min-w-0 flex-1 rounded-md border border-border bg-muted/60 px-3 py-2 font-mono text-xs text-foreground whitespace-pre-wrap break-all select-all">
                      {`curl -fsS -X POST "${monitor.heartbeatUrl}"`}
                    </pre>
                    <Button
                      variant="outline"
                      onClick={() =>
                        void copyCurl(
                          `curl -fsS -X POST "${monitor.heartbeatUrl}"`,
                        )
                      }
                      aria-label="Copy cURL command"
                      className="shrink-0"
                    >
                      {curlCopied ? (
                        <>
                          <Check
                            className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </Button>
                  </div>
                  {curlCopyError && (
                    <p className="text-xs text-destructive" role="alert">
                      {curlCopyError}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-4">
                  <p className="text-xs font-medium text-foreground">
                    Example with an existing job script
                  </p>
                  <pre className="min-w-0 rounded-md border border-border bg-muted/60 px-3 py-2 font-mono text-xs text-foreground whitespace-pre-wrap break-all select-all">
                    {`./backup.sh && curl -fsS -X POST "${monitor.heartbeatUrl}"`}
                  </pre>
                  <p className="text-xs text-muted-foreground">
                    Here <code className="font-mono">backup.sh</code> is an
                    example placeholder script. The{" "}
                    <code className="font-mono">&amp;&amp;</code> operator
                    ensures the heartbeat is sent only if the preceding command
                    exits successfully.
                  </p>
                </div>
              </CardContent>
            </Card>

            <IncidentHistory history={incidents} />
            <RecentHeartbeats history={history} />

            <EditMonitorDialog
              monitor={monitor}
              open={editOpen}
              onOpenChange={setEditOpen}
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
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
