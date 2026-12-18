import { Link } from "react-router-dom";
import type { Monitor } from "../../types/monitor.types";
import { formatDuration, formatExactTimestamp, formatRelativeTime } from "../../utils/format";
import { Card } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { MonitorActionsMenu } from "./MonitorActionsMenu";
import { MonitorStatus } from "./MonitorStatus";

interface MonitorTableProps {
  monitors: Monitor[];
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

export function MonitorTable({
  monitors,
  onEdit,
  onDelete,
}: MonitorTableProps) {
  return (
    <Card className="hidden lg:block overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
              <th scope="col" className="px-4 py-3">
                Name
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                Interval
              </th>
              <th scope="col" className="px-4 py-3">
                Grace period
              </th>
              <th scope="col" className="px-4 py-3">
                Last heartbeat
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {monitors.map((monitor) => (
              <tr
                key={monitor._id}
                className="transition-colors hover:bg-muted/30"
              >
                <td className="px-4 py-3.5 max-w-64">
                  <Link
                    to={`/monitors/${monitor._id}`}
                    className="block [overflow-wrap:anywhere] font-medium text-foreground hover:underline no-underline"
                  >
                    {monitor.name}
                  </Link>
                  {monitor.desc && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {monitor.desc}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <MonitorStatus status={monitor.status} />
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                  {formatDuration(monitor.interval)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                  {formatDuration(monitor.gracePeriod)}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                  {monitor.lastPingedAt ? (
                    <time dateTime={monitor.lastPingedAt} title={formatExactTimestamp(monitor.lastPingedAt)}>
                      {formatRelativeTime(monitor.lastPingedAt)}
                      <span className="sr-only"> {formatExactTimestamp(monitor.lastPingedAt)}</span>
                    </time>
                  ) : "Never"}
                </td>
                <td className="px-4 py-3.5 text-right whitespace-nowrap">
                  <MonitorActionsMenu
                    monitor={monitor}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function MonitorTableSkeleton() {
  return (
    <Card className="hidden lg:block overflow-hidden">
      <div className="divide-y divide-border">
        <div className="grid grid-cols-6 gap-4 bg-muted/40 px-4 py-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-3.5 w-20" />
          ))}
        </div>
        {Array.from({ length: 3 }).map((_, row) => (
          <div key={row} className="grid grid-cols-6 items-center gap-4 px-4 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="ml-auto h-7 w-7 rounded-md" />
          </div>
        ))}
      </div>
    </Card>
  );
}
