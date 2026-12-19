import { Link } from "react-router-dom";
import type { Monitor } from "../../types/monitor.types";
import { formatDuration, formatExactTimestamp, formatRelativeTime } from "../../utils/format";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { MonitorActionsMenu } from "./MonitorActionsMenu";
import { MonitorStatus } from "./MonitorStatus";

interface MonitorCardListProps {
  monitors: Monitor[];
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

export function MonitorCardList({
  monitors,
  onEdit,
  onDelete,
}: MonitorCardListProps) {
  return (
    <div className="space-y-2 lg:hidden">
      {monitors.map((monitor) => (
        <Card key={monitor._id}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/monitors/${monitor._id}`}
                  className="flex min-h-11 items-center [overflow-wrap:anywhere] text-sm font-semibold text-foreground hover:underline no-underline"
                >
                  {monitor.name}
                </Link>
                {monitor.desc && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground break-words">
                    {monitor.desc}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <MonitorStatus status={monitor.status} />
                <MonitorActionsMenu
                  monitor={monitor}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            </div>

            <dl className="mt-2 grid grid-cols-[1fr_0.8fr_1.4fr] gap-2 border-t border-border pt-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Interval</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {formatDuration(monitor.interval)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Grace</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {formatDuration(monitor.gracePeriod)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Last heartbeat</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {monitor.lastPingedAt ? (
                    <time dateTime={monitor.lastPingedAt} title={formatExactTimestamp(monitor.lastPingedAt)}>
                      {formatRelativeTime(monitor.lastPingedAt)}
                      <span className="sr-only"> {formatExactTimestamp(monitor.lastPingedAt)}</span>
                    </time>
                  ) : "Never"}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function MonitorCardListSkeleton() {
  return (
    <div className="space-y-3 lg:hidden">
      {Array.from({ length: 3 }).map((_, index) => (
        <Card key={index}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
