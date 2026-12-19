import { useState } from "react";
import { Activity, Database, MousePointerClick, RotateCcw } from "lucide-react";
import { MonitorStatus } from "./monitors/MonitorStatus";
import { Button } from "./ui/button";

const frames = [
  { times: ["09:00", "09:05", "09:10", "09:15", "09:20", "09:25"], message: "Heartbeat received", time: "09:25:00" },
  { times: ["09:05", "09:10", "09:15", "09:20", "09:25", "09:30"], message: "Ongoing incident", time: "09:31:08" },
  { times: ["09:10", "09:15", "09:20", "09:25", "09:30", "09:35"], message: "Recovered after 3m 52s", time: "09:35:00" },
];

export function ProductDemo() {
  const [step, setStep] = useState(0);
  const { times, message, time } = frames[step];
  const down = step === 1;
  return (
    <section className="demo" aria-label="Interactive monitor simulation">
      <div className="demo-bar">
        <span><MousePointerClick size={16} aria-hidden="true" />Interactive simulation</span>
        <button onClick={() => setStep(0)} aria-label="Reset demo">
          <RotateCcw size={14} aria-hidden="true" />Reset
        </button>
      </div>
      <div className="demo-content">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-muted-foreground"><Database size={21} aria-hidden="true" /></span>
          <h3 className="mr-auto font-semibold">Database Backup</h3>
          <MonitorStatus status={down ? "down" : "healthy"} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">Every 5 minutes with 1 minute of grace</p>
        <figure className="signal">
          <svg viewBox="0 0 480 116" preserveAspectRatio="none" aria-hidden="true">
            {times.map((label, i) => (
              <g key={label} transform={`translate(${i * 80}, 0)`}>
                <path d="M40 0V116" stroke="var(--border)" strokeDasharray="3 4" />
                {step > 0 && label === "09:30" ? (
                  <g stroke="var(--destructive)" strokeWidth="2.5">
                    <path d="M0 64H80" strokeDasharray="4 4" />
                    <circle cx="40" cy="64" r="10" fill="var(--card)" />
                    <path d="M36 60l8 8m0-8-8 8" />
                  </g>
                ) : (
                  <path d="M0 64 H20 L26 56 L32 72 L40 18 L49 92 L56 54 L62 64 H80"
                    fill="none" stroke="var(--line)" strokeWidth="2.7" strokeLinejoin="round" />
                )}
              </g>
            ))}
          </svg>
          <div className="flex justify-around font-mono text-xs text-muted-foreground" aria-hidden="true">
            {times.map(t => <span key={t}>{t}</span>)}
          </div>
          <figcaption className="sr-only">
            Five-minute heartbeat slots from {times[0]} to {times[5]}.
            {step ? " The 09:30 signal was missed." : " All received."}
          </figcaption>
        </figure>
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className={`flex items-center gap-2 font-semibold ${down ? "down" : "healthy"}`}>
            <Activity size={17} aria-hidden="true" />{message}
          </span>
          <span className="font-mono text-xs text-muted-foreground">{time}</span>
        </div>
      </div>
      <div className="demo-actions">
        <Button variant="outline" onClick={() => setStep((step + 1) % frames.length)}>
          {down ? "Send heartbeat" : step === 2 ? "Run demo again" : "Simulate missed heartbeat"}
        </Button>
        <span>{down ? "5m interval + 1m grace elapsed" : step === 2 ? "Incident resolved" : "Simulated time"}</span>
      </div>
    </section>
  );
}
