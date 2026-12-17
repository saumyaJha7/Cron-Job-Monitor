import { cn } from "../../lib/utils";
import type { MonitorStatus as MonitorStatusType } from "../../types/monitor.types";

const STATUS_META: Record<
  MonitorStatusType,
  { label: string; dotClass: string; badgeClass: string }
> = {
  pending: {
    label: "Pending",
    dotClass: "bg-amber-500",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  healthy: {
    label: "Healthy",
    dotClass: "bg-emerald-500",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  down: {
    label: "Down",
    dotClass: "bg-red-500",
    badgeClass:
      "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
  },
};

interface MonitorStatusProps {
  status: MonitorStatusType;
  className?: string;
}

export function MonitorStatus({ status, className }: MonitorStatusProps) {
  const meta = STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        meta.badgeClass,
        className,
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}
