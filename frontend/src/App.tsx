import { useMemo } from "react";
import { AuthCard } from "./components/AuthCard";
import { SessionView } from "./components/SessionView";
import { API_BASE_URL, useSession } from "./lib/auth-client";
import "./App.css";

function getCallbackErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  if (!error) {
    return null;
  }
  const description = params.get("error_description");
  return description ? `${error}: ${description}` : `OAuth error: ${error}`;
}

export function App() {
  const { data: sessionData, isPending, error, refetch } = useSession();
  const callbackError = useMemo(() => getCallbackErrorFromUrl(), []);

  return (
    <main className="page">
      {isPending ? (
        <section className="card">
          <p className="subtitle">Checking session...</p>
        </section>
      ) : sessionData ? (
        <SessionView sessionData={sessionData} onRefresh={() => refetch()} />
      ) : (
        <AuthCard initialError={callbackError || error?.message || null} />
      )}

      <footer className="footer">
        <span>Backend API: </span>
        <code>{API_BASE_URL}</code>
      </footer>
    </main>
  );
}

export default App;
