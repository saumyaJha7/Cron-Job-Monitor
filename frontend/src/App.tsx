import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { createQueryClient } from "./lib/query-client";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthCard } from "./components/AuthCard";
import { Skeleton } from "./components/ui/skeleton";
import { useSession } from "./lib/auth-client";
import { LandingPage } from "./pages/LandingPage";

const DashboardPage = lazy(() => import("./pages/DashboardPage").then(m => ({ default: m.DashboardPage })));
const MonitorDetailsPage = lazy(() => import("./pages/MonitorDetailsPage").then(m => ({ default: m.MonitorDetailsPage })));

function getCallbackErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  if (!error) {
    return null;
  }
  if (error === "access_denied") {
    return "Sign-in wasn’t completed. Try again or choose another provider.";
  }
  const description = params.get("error_description");
  return description ? `${error}: ${description}` : `OAuth error: ${error}`;
}

function SessionCheckingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <span role="status" className="sr-only">Checking session…</span>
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

  return <SessionWorkspace key={session.user.id} />;
}

// Keep the existing monitor keys within a single authenticated identity.
function SessionWorkspace() {
  const [client] = useState(createQueryClient);
  useEffect(() => () => client.clear(), [client]);

  return (
    <QueryClientProvider client={client}>
      <Suspense fallback={<SessionCheckingScreen />}>
        <Outlet />
      </Suspense>
    </QueryClientProvider>
  );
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
  const { data: session } = useSession();
  const { pathname } = useLocation();
  useEffect(() => {
    const home = pathname === "/";
    document.title = home ? "Cron Job Monitor | Heartbeat monitoring for scheduled jobs"
      : `${pathname === "/login" ? "Sign in" : "Monitors"} | Cron Job Monitor`;
    document.querySelector('meta[name="robots"]')?.setAttribute("content", home ? "index,follow" : "noindex,nofollow");
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/monitors/:id" element={<MonitorDetailsPage />} />
      </Route>

      <Route path="/" element={<LandingPage signedIn={Boolean(session?.user)} />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
