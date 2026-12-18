import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/monitor.api";

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404]);

export function isPermanentError(error: unknown) {
  return error instanceof ApiError && NON_RETRYABLE_STATUSES.has(error.status);
}

export const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (isPermanentError(error)) {
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
