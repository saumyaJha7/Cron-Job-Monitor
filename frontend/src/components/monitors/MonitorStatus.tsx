import type { MonitorStatus as Status } from "../../types/monitor.types";

const labels = { healthy: "Healthy", pending: "Pending", down: "Down" };

export function MonitorStatus({ status }: { status: Status }) {
  return <span className={`health ${status}`}>{labels[status]}</span>;
}
