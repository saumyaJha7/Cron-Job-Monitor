export type MonitorStatus = "pending" | "healthy" | "down";

export interface Monitor {
  _id: string;
  name: string;
  desc?: string;
  interval: number;
  notificationsEnabled: boolean;
  gracePeriod: number;
  status: MonitorStatus;
  lastPingedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MonitorDetails extends Monitor {
  statusChangedAt: string | null;
  heartbeatUrl: string;
}

export interface CreateMonitorInput {
  name: string;
  desc?: string;
  interval: number;
  notificationsEnabled?: boolean;
  gracePeriod?: number;
}

export type UpdateMonitorInput = Partial<CreateMonitorInput>;

export interface Heartbeat {
  _id: string;
  receivedAt: string;
}

export interface HeartbeatHistoryResponse {
  success: true;
  data: Heartbeat[];
}

export interface MonitorListResponse {
  success: true;
  data: Monitor[];
}

export interface MonitorMutationResponse {
  success: true;
  message: string;
  data: Monitor;
}

export interface MonitorCreateResponse {
  success: true;
  message: string;
  data: MonitorDetails;
}

export interface MonitorDetailsResponse {
  success: true;
  data: MonitorDetails;
}

export interface MonitorDeleteResponse {
  success: true;
  message: string;
}

export interface Incident {
  _id: string;
  startedAt: string;
  resolvedAt: string | null;
}

export interface IncidentHistoryResponse {
  success: true;
  data: Incident[];
}
