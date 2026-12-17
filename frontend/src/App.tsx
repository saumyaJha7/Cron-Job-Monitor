import { useEffect, useMemo, useRef } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AuthCard } from "./components/AuthCard";
import { Skeleton } from "./components/ui/skeleton";
import { useSession } from "./lib/auth-client";
import { DashboardPage } from "./pages/DashboardPage";
import { MonitorDetailsPage } from "./pages/MonitorDetailsPage";

function getCallbackErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  if (!error) {
    return null;
  }
  const description = params.get("error_description");
  return description ? `${error}: ${description}` : `OAuth error: ${error}`;
}

function SessionCheckingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-3 rounded-lg border border-border bg-card p-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3.5 w-48" />
      </div>
    </main>
  );
}

function RequireAuth() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return <SessionCheckingScreen />;
  }

  if (!session?.user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

function LoginRoute() {
  const { data: session, isPending, error } = useSession();
  const callbackError = useMemo(() => getCallbackErrorFromUrl(), []);

  if (isPending) {
    return <SessionCheckingScreen />;
  }

  if (session?.user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AuthCard initialError={callbackError || error?.message || null} />;
}

export function App() {
  const { data: session, isPending } = useSession();
  const qc = useQueryClient();
  const previousUserIdRef = useRef<string | null | undefined>(undefined);

  const currentUserId = isPending ? undefined : (session?.user?.id ?? null);

  useEffect(() => {
    if (currentUserId === undefined) {
      return;
    }

    const prevUserId = previousUserIdRef.current;
    if (prevUserId !== undefined && prevUserId !== currentUserId) {
      qc.clear();
    }
    previousUserIdRef.current = currentUserId;
  }, [currentUserId, qc]);

  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/monitors/:id" element={<MonitorDetailsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
