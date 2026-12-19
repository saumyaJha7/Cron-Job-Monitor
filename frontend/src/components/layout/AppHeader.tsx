import { useState } from "react";
import { Link } from "react-router-dom";
import { Brand } from "./Brand";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { ChevronDown, LogOut } from "lucide-react";
import { signOut, useSession } from "../../lib/auth-client";
import { Button } from "../ui/button";

export function AppHeader() {
  const { data: session } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const user = session?.user;
  const initials = (user?.name || user?.email || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase();

  async function handleSignOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      // RequireAuth redirects once Better Auth has published the signed-out session.
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-border bg-card">
      <div className="workspace flex min-h-15 items-center justify-between gap-2">
        <div className="flex items-center gap-6 min-w-0">
          <a href="#workspace" className="skip">Skip to content</a>
          <Brand to="/" />

          <nav aria-label="Primary navigation" className="hidden sm:flex items-center gap-4">
            <Link
              aria-current="location"
              className="text-sm font-medium"
              to="/dashboard"
            >
              Monitors
            </Link>
          </nav>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="min-w-0 px-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border bg-muted text-xs">{initials}</span>
              <span className="hidden truncate sm:block">{user?.name || user?.email}</span>
              <span className="sr-only">Account menu</span>
              <ChevronDown aria-hidden="true" size={14} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <p className="max-w-56 truncate border-b px-3 py-2 text-xs text-muted-foreground">{user?.email}</p>
            <DropdownMenuItem disabled={signingOut} onSelect={() => void handleSignOut()}>
              <LogOut aria-hidden="true" size={15} /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
