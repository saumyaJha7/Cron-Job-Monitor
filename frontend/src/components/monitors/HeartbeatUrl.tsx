import { Check, Copy, Lock } from "lucide-react";
import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { Button } from "../ui/button";

interface HeartbeatUrlProps {
  url: string;
}

export function HeartbeatUrl({ url }: HeartbeatUrlProps) {
  const { copied, copyError, copy } = useCopyToClipboard();

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="min-w-0 flex-1 rounded-md border border-border bg-muted/60 px-3 py-2 font-mono text-xs text-foreground break-all select-all">
          {url}
        </div>
        <Button
          variant="outline"
          onClick={() => void copy(url)}
          aria-label="Copy heartbeat URL"
          className="shrink-0"
        >
          {copied ? (
            <>
              <Check
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </Button>
      </div>

      {copyError && (
        <p className="text-xs text-destructive" role="alert">
          {copyError}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Keep this URL private. Anyone possessing it can submit heartbeats for
          this monitor.
        </span>
      </p>
    </div>
  );
}
