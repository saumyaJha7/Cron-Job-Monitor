import { Activity, CircleCheck, CircleMinus, Clock3 } from "lucide-react";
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
    ["Total monitors", monitors.length, Activity, "text-primary"],
    ["Healthy", healthy, CircleCheck, "healthy"],
    ["Down", down, CircleMinus, "down"],
    ["Pending", pending, Clock3, "pending"],
  ] as const;

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
      {stats.map(([label, count, Icon, color]) => (
        <div key={label} className="bg-card p-4 sm:p-5">
          <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Icon size={17} className={color} aria-hidden="true" />{label}
          </dt>
          <dd className={`mt-2 text-3xl font-bold tracking-tight ${label === "Down" && count ? "down" : ""}`}>{count.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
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
