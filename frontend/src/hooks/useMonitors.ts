import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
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
  CreateMonitorInput,
  UpdateMonitorInput,
} from "../types/monitor.types";

export const monitorKeys = {
  all: ["monitors"] as const,
  detail: (id: string) => ["monitors", id] as const,
  incidents: (id: string) => ["monitors", id, "incidents"] as const,
  heartbeats: (id: string) => ["monitors", id, "heartbeats"] as const,
};

export function useMonitors() {
  const { data: session } = useSession();

  return useQuery({
    queryKey: monitorKeys.all,
    queryFn: getMonitors,
    enabled: Boolean(session?.user),
  });
}

export function useMonitor(id: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: monitorKeys.detail(id ?? ""),
    queryFn: () => getMonitorById(id!),
    enabled: Boolean(session?.user && id),
  });
}

export function useHeartbeatHistory(id: string | undefined) {
  const { data: session } = useSession();

  return useQuery({
    queryKey: monitorKeys.heartbeats(id ?? ""),
    queryFn: () => getHeartbeatHistory(id!),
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
        qc.invalidateQueries({ queryKey: monitorKeys.all }),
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
    queryKey: monitorKeys.incidents(id ?? ""),
    queryFn: () => getIncidentHistory(id!),
    enabled: Boolean(session?.user && id),
  });
}
