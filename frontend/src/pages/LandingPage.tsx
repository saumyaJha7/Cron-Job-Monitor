import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, ChevronDown, CircleCheck, CircleMinus, Database, FileText,
  Menu, RefreshCw, Terminal, X,
} from "lucide-react";
import { Brand } from "../components/layout/Brand";
import { ProductDemo } from "../components/ProductDemo";
import { MonitorStatus } from "../components/monitors/MonitorStatus";
import { SignalPath } from "../components/SignalPath";
import "./landing.css";

const repo = "https://github.com/saumyaJha7/Cron-Job-Monitor";
const examples = [
  [Database, "Database Backup", "healthy", "5 min", "1 min", "24s ago"],
  [RefreshCw, "Payment Reconciliation", "down", "15 min", "2 min", "21m ago"],
  [FileText, "Report Generator", "healthy", "1 hour", "5 min", "12m ago"],
  [Terminal, "Data Synchronization", "pending", "30 min", "2 min", "Never"],
] as const;

function Preview() {
  return (
    <section className="preview" aria-label="Example dashboard">
      <div className="preview-head"><h2>Monitors</h2><span>Example data</span></div>
      <table>
        <thead><tr>{["Monitor", "Status", "Interval", "Grace period", "Last heartbeat"].map(label =>
          <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{examples.map(([Icon,name,status,interval,grace,last]) =>
          <tr key={name}>
            <th scope="row"><Icon size={16} aria-hidden="true"/>{name}<small>Every {interval}</small></th>
            <td><MonitorStatus status={status} /><small>Last ping {last === "Never" ? "—" : last}</small></td><td>{interval}</td><td>{grace}</td><td>{last}</td>
          </tr>)}</tbody>
      </table>
    </section>
  );
}

export function LandingPage({ signedIn }: { signedIn: boolean }) {
  const [menu, setMenu] = useState(false);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menu) return;
    // Tapping outside a button in mobile WebKit may not change keyboard focus.
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setMenu(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [menu]);

  const create = signedIn ? "/dashboard?create=1" : "/login?create=1";
  return (
    <div className="landing" onKeyDown={event => {
      if (event.key === "Escape" && menu) {
        setMenu(false);
        document.getElementById("menu-toggle")?.focus();
      }
    }}>
      <a href="#intro" className="skip">Skip to content</a>
      <header ref={header} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
      }}>
        <div className="wrap mast">
          <Brand />
          <button id="menu-toggle" aria-label="Navigation" aria-controls="links"
            aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
          <nav id="links" aria-label="Main" data-open={menu}>
            <a onClick={() => setMenu(false)} href="#how">How it works</a>
            <a onClick={() => setMenu(false)} href="#features">Features</a>
            <a onClick={() => setMenu(false)} href="#demo">Demo</a>
            <a href={repo}>GitHub <ArrowUpRight aria-hidden="true" size={15} /></a>
            {!signedIn && <Link className="mobile-login" to="/login">Sign in</Link>}
          </nav>
          <div className="account">
            {!signedIn && <Link to="/login">Sign in</Link>}
            <Link className="action" to={signedIn ? "/dashboard" : create}>
              {signedIn ? "Dashboard" : "Get started"}
            </Link>
          </div>
        </div>
      </header>
      <main id="intro">
        <div className="wrap hero">
          <h1>Know when your<br/><span>cron jobs stop running.</span></h1>
          <p>Monitor scheduled jobs with a simple heartbeat URL. Detect missed runs, track downtime, and see when jobs recover.</p>
          <div className="hero-links">
            <Link className="action" to={create}>Start monitoring</Link>
            <a className="action quiet" href="#how">See how it works <ChevronDown aria-hidden="true" size={16} /></a>
          </div>
          <SignalPath />
        </div>
        <div className="wrap"><Preview /></div>
        <section id="demo" className="wrap section split">
          <div>
            <h2>Scheduled jobs can fail silently.</h2>
            <p>After the expected interval and grace period pass, the next check flags the missed heartbeat and opens an incident.</p>
            <p>Try missing a run, then send a heartbeat to see how recovery works.</p>
          </div>
          <ProductDemo />
        </section>
        <section id="how" className="wrap section">
          <h2>How it works</h2>
          <p>Keep your existing scheduler. Add one request to the end of your job.</p>
          <ol className="steps">
            <li>
              <h3>Configure</h3>
              <p>Name the job, set its expected interval, and choose a grace period.</p>
              <dl className="sample">
                <div><dt>Job</dt><dd>Database Backup</dd></div>
                <div><dt>Interval</dt><dd>5 minutes</dd></div>
                <div><dt>Grace period</dt><dd>1 minute</dd></div>
              </dl>
            </li>
            <li>
              <h3>Integrate</h3>
              <p>Use <code>&amp;&amp;</code> to send the signal only after your script exits successfully.</p>
              <pre className="sample terminal"><code translate="no">{'./backup.sh && curl -fsS -X POST \\\n  "https://example.com/api/heartbeat/YOUR_TOKEN"'}</code></pre>
            </li>
            <li>
              <h3>Monitor</h3>
              <p>The dashboard checks every 10 seconds while visible. The next heartbeat resolves an open incident.</p>
              <ul className="sample events">
                <li><CircleCheck aria-hidden="true" className="healthy" />Heartbeat received</li>
                <li><CircleMinus aria-hidden="true" className="down" />Missed signal, monitor down</li>
                <li><CircleCheck aria-hidden="true" className="healthy" />Next heartbeat, job recovers</li>
              </ul>
            </li>
          </ol>
        </section>
        <section id="features" className="wrap section split">
          <div>
            <h2>From receipt to recovery.</h2>
            <p>Track backups, report generation, data syncs and maintenance scripts from one dashboard.</p>
          </div>
          <dl className="capabilities">
            <div><dt>Job schedules</dt><dd>Choose an interval and grace period for each job.</dd></div>
            <div><dt>Heartbeat history</dt><dd>Review up to 50 recent signals in local time. Receipts expire after 30 days.</dd></div>
            <div><dt>Incident history</dt><dd>See when downtime was detected, how long it lasted and when the monitor recovered.</dd></div>
          </dl>
        </section>
        <section className="final">
          <h2>Know your jobs are running.</h2>
          <Link className="action" to={create}>Create your first monitor</Link>
        </section>
      </main>
      <footer className="wrap">
        <Brand />
        <a onClick={() => setMenu(false)} href="#how">How it works</a>
        <a href={repo}>GitHub <ArrowUpRight aria-hidden="true" size={15} /></a>
      </footer>
    </div>
  );
}
