import { Link } from "react-router-dom";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link translate="no" className="brand" to={to}>
      <img width="34" height="34" alt="" src="/favicon.svg" />
      Cron Job Monitor
    </Link>
  );
}
