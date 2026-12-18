import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Brand } from "./Brand";
import { LogOut } from "lucide-react";
import { signOut, useSession } from "../../lib/auth-client";
import { Button } from "../ui/button";

export function AppHeader() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user;
  const initials = (user?.name || user?.email || "U")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  async function handleSignOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
      queryClient.clear();
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-border bg-card">
      <div className="workspace flex min-h-17 items-center justify-between gap-2">
        <div className="flex items-center gap-6 min-w-0">
          <a href="#workspace" className="skip">Skip to content</a>
          <Brand to="/dashboard" />

          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-4">
            <Link
              aria-current={location.pathname === "/dashboard" ? "page" : undefined}
              to="/dashboard"
              className={
                location.pathname === "/dashboard"
                  ? "rounded-md bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"
                  : "rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
              }
            >
              Monitors
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3 min-w-0">
          {user && (
            <div className="flex items-center gap-2.5 min-w-0">
              {user.image ? (
                <img
                  src={user.image}
                  alt=""
                  width={28} height={28}
                  className="h-7 w-7 rounded-full border border-border object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-primary/10 text-primary text-xs font-medium text-foreground shrink-0"
                  aria-hidden="true"
                >
                  {initials}
                </div>
              )}
              <span className="hidden sm:inline truncate max-w-44 text-sm text-muted-foreground">
                {user.name || user.email}
              </span>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {signingOut ? "Signing out…" : "Sign out"}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
}
