import { useEffect } from "react";
import { isPermanentError } from "../lib/query-client";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ApiError,
  createMonitor,
  deleteMonitor,
  getHeartbeatHistory,
  getIncidentHistory,
  getMonitorById,
  getMonitors,
  updateMonitor,
} from "../api/monitor.api";
import { useSession } from "../lib/auth-client";
import type {
  MonitorDetails,
  CreateMonitorInput,
  UpdateMonitorInput,
} from "../types/monitor.types";

export const monitorKeys = {
  all: ["monitors"] as const,
  detail: (id: string) => ["monitors", id] as const,
  incidents: (id: string) => ["monitors", id, "incidents"] as const,
  heartbeats: (id: string) => ["monitors", id, "heartbeats"] as const,
};

export const MONITOR_REFETCH_INTERVAL_MS = 10_000;
const HISTORY_REFETCH_INTERVAL_MS = 60_000;

function polling(interval: number) {
  return {
    refetchInterval: ({ state }: { state: { error: Error | null } }) =>
      isPermanentError(state.error) ? false : interval,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  } as const;
}

function useCheckExpiry(error: unknown) {
  const { refetch } = useSession();
  const expired = error instanceof ApiError && error.status === 401;
  useEffect(() => {
    if (expired) void refetch();
  }, [expired, refetch]);
}

export function useMonitors() {
  const { data: session } = useSession();

  const query = useQuery({
    ...polling(MONITOR_REFETCH_INTERVAL_MS),
    queryKey: monitorKeys.all,
    queryFn: ({ signal }) => getMonitors(signal),
    enabled: Boolean(session?.user),
  });
  useCheckExpiry(query.error);
  return query;
}

export function useMonitor(id: string | undefined) {
  const { data: session } = useSession();

  const qc = useQueryClient();
  const query = useQuery({
    ...polling(MONITOR_REFETCH_INTERVAL_MS),
    queryKey: monitorKeys.detail(id ?? ""),
    enabled: Boolean(session?.user && id),
    queryFn: async ({ signal, queryKey }) => {
      const monitorId = queryKey[1];
      const previous = qc.getQueryData<MonitorDetails>(queryKey);
      const hearts = monitorKeys.heartbeats(monitorId);
      const incidents = monitorKeys.incidents(monitorId);
      // Manual refresh, focus or fallback may already refresh a history in parallel.
      const beforeHearts = qc.getQueryState(hearts);
      const beforeIncidents = qc.getQueryState(incidents);
      const next = await getMonitorById(monitorId, signal);
      if (!previous || signal.aborted) return next;

      function refreshHistory(key: readonly string[], before: typeof beforeHearts) {
        const current = qc.getQueryState(key);
        if (before?.dataUpdateCount !== current?.dataUpdateCount ||
            before?.errorUpdateCount !== current?.errorUpdateCount) return;
        void qc.refetchQueries({ queryKey: key, exact: true, type: "active" }, { cancelRefetch: false });
      }

      if (previous.lastPingedAt !== next.lastPingedAt) refreshHistory(hearts, beforeHearts);
      if (previous.statusChangedAt !== next.statusChangedAt || previous.status !== next.status) {
        refreshHistory(incidents, beforeIncidents);
      }
      return next;
    },
  });
  useCheckExpiry(query.error);
  return query;
}

export function useHeartbeatHistory(id: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    ...polling(HISTORY_REFETCH_INTERVAL_MS),
    queryKey: monitorKeys.heartbeats(id ?? ""),
    queryFn: ({ signal }) => getHeartbeatHistory(id!, signal),
    enabled: Boolean(session?.user && id),
  });
}

export function useCreateMonitor() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateMonitorInput) => createMonitor(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: monitorKeys.all }),
  });
}

export function useUpdateMonitor() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateMonitorInput }) =>
      updateMonitor(id, data),
    onSuccess: (_updated, { id }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: monitorKeys.all, exact: true }),
        qc.invalidateQueries({ queryKey: monitorKeys.detail(id) }),
      ]),
  });
}

export function useDeleteMonitor() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteMonitor(id),
    onSuccess: async (_res, id) => {
      await qc.cancelQueries({ queryKey: monitorKeys.detail(id) });
      qc.removeQueries({ queryKey: monitorKeys.detail(id) });
      await qc.invalidateQueries({ queryKey: monitorKeys.all });
    },
  });
}

export function useIncidentHistory(id: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    ...polling(HISTORY_REFETCH_INTERVAL_MS),
    queryKey: monitorKeys.incidents(id ?? ""),
    queryFn: ({ signal }) => getIncidentHistory(id!, signal),
    enabled: Boolean(session?.user && id),
  });
}
