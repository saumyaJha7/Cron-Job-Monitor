import { useState } from "react";
import { API_BASE_URL, signOut, useSession } from "../lib/auth-client";

type SessionData = NonNullable<ReturnType<typeof useSession>["data"]>;

interface SessionViewProps {
  sessionData: SessionData;
  onRefresh: () => Promise<void>;
}

interface ProtectedTestResult {
  status: number;
  body: unknown;
}

export function SessionView({ sessionData, onRefresh }: SessionViewProps) {
  const { user, session } = sessionData;
  const [signingOut, setSigningOut] = useState(false);
  const [testingApi, setTestingApi] = useState(false);
  const [apiResult, setApiResult] = useState<ProtectedTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initials = (user.name || user.email || "U")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  async function handleTestProtectedRoute() {
    setError(null);
    setTestingApi(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/me`, {
        credentials: "include",
      });
      const body: unknown = await response.json();
      setApiResult({ status: response.status, body });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to call protected endpoint.",
      );
    } finally {
      setTestingApi(false);
    }
  }

  async function handleSignOut() {
    setError(null);
    setSigningOut(true);

    try {
      const result = await signOut();
      if (result?.error) {
        setError(result.error.message || "Failed to sign out.");
        return;
      }
      setApiResult(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign out.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <span className="badge badge-success">Authenticated</span>
        <h1>Active Session</h1>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="profile-row">
        {user.image ? (
          <img
            src={user.image}
            alt={user.name || "User avatar"}
            className="avatar"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="avatar avatar-fallback" aria-hidden="true">
            {initials}
          </div>
        )}

        <div className="profile-meta">
          <div className="profile-name">{user.name || "Unnamed User"}</div>
          <div className="profile-email">{user.email}</div>
        </div>
      </div>

      <dl className="details-grid">
        <div>
          <dt>User ID</dt>
          <dd>
            <code>{user.id}</code>
          </dd>
        </div>
        <div>
          <dt>Email Verified</dt>
          <dd>{user.emailVerified ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt>Session ID</dt>
          <dd>
            <code>{session.id}</code>
          </dd>
        </div>
        <div>
          <dt>Expires At</dt>
          <dd>{new Date(session.expiresAt).toLocaleString()}</dd>
        </div>
      </dl>

      <div className="actions-row">
        <button
          type="button"
          className="btn-secondary"
          disabled={testingApi}
          onClick={() => void handleTestProtectedRoute()}
        >
          {testingApi ? "Calling /api/me..." : "Test Protected GET /api/me"}
        </button>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => void onRefresh()}
        >
          Refresh Session
        </button>

        <button
          type="button"
          className="btn-danger"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
        >
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>

      {apiResult && (
        <div className="api-output">
          <div className="api-output-header">
            <span>GET /api/me</span>
            <span
              className={
                apiResult.status >= 200 && apiResult.status < 300
                  ? "status-ok"
                  : "status-err"
              }
            >
              HTTP {apiResult.status}
            </span>
          </div>
          <pre>{JSON.stringify(apiResult.body, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
