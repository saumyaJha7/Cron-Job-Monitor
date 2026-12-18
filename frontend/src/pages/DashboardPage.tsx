import { SyncStatus } from "../components/SyncStatus";
import { isPermanentError } from "../lib/query-client";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { AlertCircle, Plus, RefreshCw } from "lucide-react";
import { ApiError } from "../api/monitor.api";
import { RefreshButton } from "../components/RefreshButton";
import { AppHeader } from "../components/layout/AppHeader";
import { CreateMonitorDialog } from "../components/monitors/CreateMonitorDialog";
import { DeleteMonitorDialog } from "../components/monitors/DeleteMonitorDialog";
import { EditMonitorDialog } from "../components/monitors/EditMonitorDialog";
import {
  MonitorCardList,
  MonitorCardListSkeleton,
} from "../components/monitors/MonitorCard";
import { MonitorEmptyState } from "../components/monitors/MonitorEmptyState";
import {
  MonitorSummary,
  MonitorSummarySkeleton,
} from "../components/monitors/MonitorSummary";
import {
  MonitorTable,
  MonitorTableSkeleton,
} from "../components/monitors/MonitorTable";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { useMonitors } from "../hooks/useMonitors";
import type { Monitor } from "../types/monitor.types";

export function DashboardPage() {
  const { data, dataUpdatedAt, isPaused, isPending: isLoading, isError, error, refetch, isFetching } =
    useMonitors();
  const monitors = isPermanentError(error) ? undefined : data;

  const [params, setParams] = useSearchParams();
  const createOpen = params.get("create") === "1";
  function setCreateOpen(open: boolean) {
    setParams(open ? { create: "1" } : {}, { replace: true });
  }
  const [editingMonitor, setEditingMonitor] = useState<Monitor | null>(null);
  const [deletingMonitor, setDeletingMonitor] = useState<Monitor | null>(null);

  const errorMessage =
    error instanceof ApiError
      ? error.message
      : "Failed to load monitors. Please try again.";

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main id="workspace" className="workspace space-y-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1>Monitors</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">Check the latest heartbeat from each scheduled job.</p>
            <SyncStatus updatedAt={monitors ? dataUpdatedAt : 0} failed={isError && !!monitors} paused={isPaused} />
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton onRefresh={() => refetch({ cancelRefetch: false })} />
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Monitor</span>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <MonitorSummarySkeleton />
        ) : monitors ? (
          <MonitorSummary monitors={monitors} />
        ) : null}

        {isLoading ? (
          <>
            <span role="status" className="sr-only">Loading monitors…</span>
            <MonitorTableSkeleton />
            <MonitorCardListSkeleton />
          </>
        ) : isError && !monitors ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <AlertCircle
                className="h-8 w-8 text-destructive"
                aria-hidden="true"
              />
              <h2 role="alert" className="mt-3 text-sm font-semibold text-foreground">
                Unable to load monitors
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {errorMessage}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>{isFetching ? "Retrying…" : "Retry"}</span>
              </Button>
            </CardContent>
          </Card>
        ) : monitors && monitors.length === 0 ? (
          <MonitorEmptyState onCreateClick={() => setCreateOpen(true)} />
        ) : monitors ? (
          <>
            <MonitorTable
              monitors={monitors}
              onEdit={(monitor) => setEditingMonitor(monitor)}
              onDelete={(monitor) => setDeletingMonitor(monitor)}
            />
            <MonitorCardList
              monitors={monitors}
              onEdit={(monitor) => setEditingMonitor(monitor)}
              onDelete={(monitor) => setDeletingMonitor(monitor)}
            />
          </>
        ) : null}
      </main>

      <CreateMonitorDialog open={createOpen} onOpenChange={setCreateOpen} />

      <EditMonitorDialog
        monitor={editingMonitor}
        open={Boolean(monitors && editingMonitor)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingMonitor(null);
          }
        }}
      />

      <DeleteMonitorDialog
        monitor={deletingMonitor}
        open={Boolean(monitors && deletingMonitor)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingMonitor(null);
          }
        }}
      />
    </div>
  );
}
