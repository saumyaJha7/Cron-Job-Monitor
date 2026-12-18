import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "./ui/button";

export function RefreshButton({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button variant="outline" disabled={busy} aria-busy={busy} onClick={refresh}>
      <RefreshCw size={16} className={busy ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
      Refresh
    </Button>
  );
}
