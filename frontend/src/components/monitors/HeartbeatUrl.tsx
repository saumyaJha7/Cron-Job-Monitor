import { useState } from "react";
import { Check, Copy, Eye, EyeOff, Lock } from "lucide-react";
import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";

function CopyValue({ label, value }: { label: string; value: string }) {
  const { copied, copyError, copy } = useCopyToClipboard();
  return (
    <div>
      <Button variant="outline" onClick={() => void copy(value)} aria-label={`Copy ${label}`}>
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        <span role="status">{copied ? "Copied" : "Copy"}</span>
      </Button>
      {copyError && <p className="mt-2 text-xs text-destructive" role="alert">{copyError}</p>}
    </div>
  );
}

export function HeartbeatUrl({ url }: { url: string }) {
  const [visible, setVisible] = useState(false);
  const [script, setScript] = useState(false);
  const masked = url.slice(0, url.lastIndexOf("/") + 1) + "••••••••••••";
  const shown = visible ? url : masked;
  const command = (endpoint: string) =>
    `${script ? "./backup.sh && " : ""}curl -fsS -X POST "${endpoint}"`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Heartbeat integration</CardTitle>
        <CardDescription>Send a POST request to this URL after each successful run.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <code translate="no" className="w-full rounded-lg border bg-background p-3 text-sm break-all sm:w-auto sm:min-w-0 sm:flex-1">{shown}</code>
          <Button variant="outline" onClick={() => setVisible(!visible)} aria-expanded={visible}>
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {visible ? "Hide" : "Reveal"}
          </Button>
          <CopyValue label="heartbeat URL" value={url} />
        </div>
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Lock size={16} className="mt-0.5 pending" aria-hidden="true" />
          Keep this URL private. Anyone with the token can send heartbeats. Copy includes the full token.
        </p>
        <div className="border-t pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Command example" className="flex gap-1">
              {["cURL", "Scheduled script"].map((name, i) => (
                <Button key={name} size="sm" variant={script === Boolean(i) ? "secondary" : "ghost"}
                  aria-pressed={script === Boolean(i)} onClick={() => setScript(Boolean(i))}>
                  {name}
                </Button>
              ))}
            </div>
            <CopyValue key={String(script)} label={script ? "script command" : "cURL command"} value={command(url)} />
          </div>
          <pre className="rounded-lg bg-[#101b31] p-4 text-[13px] leading-relaxed whitespace-pre-wrap break-all text-slate-100 dark:bg-slate-950">
            <code translate="no">{command(shown)}</code>
          </pre>
          {script && <p className="mt-3 text-sm text-muted-foreground">
            Replace <code>./backup.sh</code> with your command. The <code>&amp;&amp;</code> operator sends the heartbeat only if the command succeeds.
          </p>}
        </div>
      </CardContent>
    </Card>
  );
}
