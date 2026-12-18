import { RefreshCw } from "lucide-react";
import { Button } from "./ui/button";

export function RefreshButton({ busy, onRefresh }: { busy: boolean; onRefresh: () => void }) {
  return (
    <Button variant="outline" disabled={busy} aria-busy={busy} onClick={onRefresh}>
      <RefreshCw size={16} className={busy ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
      Refresh
    </Button>
  );
}
