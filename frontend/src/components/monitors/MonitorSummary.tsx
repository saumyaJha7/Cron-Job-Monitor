import type { Monitor } from "../../types/monitor.types";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";

interface MonitorSummaryProps {
  monitors: Monitor[];
}

export function MonitorSummary({ monitors }: MonitorSummaryProps) {
  let healthy = 0;
  let down = 0;
  let pending = 0;

  for (const monitor of monitors) {
    if (monitor.status === "healthy") {
      healthy += 1;
    } else if (monitor.status === "down") {
      down += 1;
    } else {
      pending += 1;
    }
  }

  const stats = [
    { label: "Total", value: monitors.length, dotClass: "bg-foreground/60" },
    { label: "Healthy", value: healthy, dotClass: "bg-emerald-500" },
    { label: "Down", value: down, dotClass: "bg-red-500" },
    { label: "Pending", value: pending, dotClass: "bg-amber-500" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stats.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span
                className={`h-2 w-2 rounded-full ${item.dotClass}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              {item.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function MonitorSummarySkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="p-4">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="mt-3 h-7 w-10" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
