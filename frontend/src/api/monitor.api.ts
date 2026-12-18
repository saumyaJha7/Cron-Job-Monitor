import { API_BASE_URL } from "../lib/auth-client";
import type {
  CreateMonitorInput,
  Heartbeat,
  HeartbeatHistoryResponse,
  Incident,
  IncidentHistoryResponse,
  Monitor,
  MonitorCreateResponse,
  MonitorDeleteResponse,
  MonitorDetails,
  MonitorDetailsResponse,
  MonitorListResponse,
  MonitorMutationResponse,
  UpdateMonitorInput,
} from "../types/monitor.types";

interface ErrorBody {
  message?: string;
  errors?: {
    formErrors?: string[];
    fieldErrors?: Record<string, string[]>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly formErrors?: string[];
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    details?: ErrorBody["errors"],
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.formErrors = details?.formErrors;
    this.fieldErrors = details?.fieldErrors;
  }
}

function getDefaultErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Please check your input and try again.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "Monitor not found.";
    default:
      return "Something went wrong. Please try again.";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      0,
      "Unable to reach the server. Please check your connection and try again.",
    );
  }

  let rawText = "";
  try {
    rawText = await response.text();
  } catch {
    throw new ApiError(response.status, getDefaultErrorMessage(response.status));
  }

  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new ApiError(
        response.status,
        getDefaultErrorMessage(response.status),
      );
    }
  }

  if (!response.ok) {
    const errorPayload =
      typeof parsed === "object" && parsed !== null
        ? (parsed as ErrorBody)
        : null;
    const message =
      errorPayload?.message?.trim() || getDefaultErrorMessage(response.status);
    throw new ApiError(response.status, message, errorPayload?.errors);
  }

  if (parsed === null || typeof parsed !== "object") {
    throw new ApiError(
      response.status,
      "Received an unexpected response from the server.",
    );
  }

  return parsed as T;
}

export async function createMonitor(
  data: CreateMonitorInput,
): Promise<MonitorDetails> {
  const res = await requestJson<MonitorCreateResponse>("/api/monitor", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return res.data;
}

export async function getMonitors(signal?: AbortSignal): Promise<Monitor[]> {
  const res = await requestJson<MonitorListResponse>("/api/monitor", { signal });
  return res.data;
}

export async function getMonitorById(id: string, signal?: AbortSignal): Promise<MonitorDetails> {
  const res = await requestJson<MonitorDetailsResponse>(
    `/api/monitor/${encodeURIComponent(id)}`,
    { signal },
  );
  return res.data;
}

export async function getHeartbeatHistory(id: string, signal?: AbortSignal): Promise<Heartbeat[]> {
  const res = await requestJson<HeartbeatHistoryResponse>(
    `/api/monitor/${encodeURIComponent(id)}/heartbeats`,
    { signal },
  );
  return res.data;
}

export async function updateMonitor(
  id: string,
  data: UpdateMonitorInput,
): Promise<Monitor> {
  const res = await requestJson<MonitorMutationResponse>(
    `/api/monitor/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    },
  );
  return res.data;
}

export async function deleteMonitor(id: string): Promise<MonitorDeleteResponse> {
  return requestJson<MonitorDeleteResponse>(
    `/api/monitor/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

export async function getIncidentHistory(id: string, signal?: AbortSignal): Promise<Incident[]> {
  const res = await requestJson<IncidentHistoryResponse>(
    `/api/monitor/${encodeURIComponent(id)}/incidents`,
    { signal },
  );
  return res.data;
}
