import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Brand } from "./layout/Brand";
import { signIn } from "../lib/auth-client";
import { Button } from "./ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "./ui/card";

type Provider = "google" | "github";

interface AuthCardProps {
  initialError?: string | null;
}

export function AuthCard({ initialError = null }: AuthCardProps) {
  const [params] = useSearchParams();
  const intent = params.get("create") === "1" ? "?create=1" : "";
  const [loadingProvider, setLoadingProvider] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(initialError);

  async function handleSocialSignIn(provider: Provider) {
    setError(null);
    setLoadingProvider(provider);

    try {
      const result = await signIn.social({
        provider,
        callbackURL: `${window.location.origin}/dashboard${intent}`,
        errorCallbackURL: `${window.location.origin}/login${intent}`,
      });

      if (result?.error) {
        setError(
          result.error.message ||
            `Failed to start ${provider} sign-in (status ${result.error.status}).`,
        );
        setLoadingProvider(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reach authentication server.",
      );
      setLoadingProvider(null);
    }
  }

  return (
    <main className="auth-bg flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-12">
      <Brand />
      <Card className="w-full max-w-[420px] p-2 shadow-sm">
        <CardHeader className="space-y-3 pb-6">
          <h1 className="text-2xl font-bold">Sign in to Cron Job Monitor</h1>
          <CardDescription>
            {intent ? "Sign in to create your first monitor." : "Check job health, heartbeats, and incident history."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <Button
            variant="outline"
            className="h-12 w-full"
            disabled={loadingProvider !== null}
            onClick={() => void handleSocialSignIn("google")}
          >
            <GoogleIcon />
            <span>
              {loadingProvider === "google"
                ? "Redirecting to Google…"
                : "Continue with Google"}
            </span>
          </Button>

          <Button
            variant="outline"
            className="h-12 w-full"
            disabled={loadingProvider !== null}
            onClick={() => void handleSocialSignIn("github")}
          >
            <GitHubIcon />
            <span>
              {loadingProvider === "github"
                ? "Redirecting to GitHub…"
                : "Continue with GitHub"}
            </span>
          </Button>
        </CardContent>
      </Card>
      <Link className="inline-flex items-center gap-2 rounded-md bg-background p-3 text-sm font-semibold hover:underline" to="/">
        <ArrowLeft size={16} aria-hidden="true" /> Back to home
      </Link>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.2 11.39.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.82.58A12.01 12.01 0 0 0 24 12.5C24 5.87 18.63.5 12 .5Z" />
    </svg>
  );
}
