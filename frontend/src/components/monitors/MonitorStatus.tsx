import { CircleCheck, CircleMinus, Clock3 } from "lucide-react";
import type { MonitorStatus as Status } from "../../types/monitor.types";

const states = {
  healthy: ["Healthy", CircleCheck],
  pending: ["Pending", Clock3],
  down: ["Down", CircleMinus],
} as const;

export function MonitorStatus({ status }: { status: Status }) {
  const [label, Icon] = states[status];
  return (
    <span className={`health ${status}`}>
      <Icon size={14} aria-hidden="true" />{label}
    </span>
  );
}
