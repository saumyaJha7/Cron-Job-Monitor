import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, ChevronDown, CircleCheck, CircleMinus, Clock3,
  Database, FileText, History, Menu, RefreshCw, ShieldCheck, Terminal, X,
} from "lucide-react";
import { Brand } from "../components/layout/Brand";
import { ProductDemo } from "../components/ProductDemo";
import "./landing.css";

const repo = "https://github.com/saumyaJha7/Cron-Job-Monitor";
const cases = [
  [Database, "Database backups"], [FileText, "Scheduled reports"],
  [RefreshCw, "Data syncs"], [Terminal, "Maintenance scripts"],
] as const;
const features = [
  [Clock3, "Flexible timing", "Set an interval and allow extra time for jobs that sometimes run long."],
  [History, "Heartbeat history", "Review the latest 50 signals in local time. Receipts expire after 30 days."],
  [ShieldCheck, "Incident history", "See when downtime was detected and when the next heartbeat closed it."],
] as const;

export function LandingPage({ signedIn }: { signedIn: boolean }) {
  const [menu, setMenu] = useState(false);
  const create = signedIn ? "/dashboard?create=1" : "/login?create=1";
  return (
    <div className="landing" onKeyDown={event => {
      if (event.key === "Escape" && menu) {
        setMenu(false);
        document.getElementById("menu-toggle")?.focus();
      }
    }}>
      <a href="#intro" className="skip">Skip to content</a>
      <header onBlur={event => {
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
          <div>
            <h1>Know when your cron jobs stop running.</h1>
            <p>Give each scheduled job a heartbeat URL. Spot missed runs, track downtime, and see when your jobs recover.</p>
            <div className="hero-links">
              <Link className="action" to={create}>Create a monitor</Link>
              <a className="action quiet" href="#how">See how it works <ChevronDown aria-hidden="true" size={16} /></a>
            </div>
          </div>
          <ProductDemo />
        </div>
        <section className="examples">
          <div className="wrap">
            <h2>Scheduled jobs can fail silently.</h2>
            <p>A missing backup or a stale report may be the first clue. Check for the signal you expected.</p>
            <ul>{cases.map(([Icon, label]) => <li key={label}><Icon aria-hidden="true" size={19} />{label}</li>)}</ul>
          </div>
        </section>
        <section id="how" className="wrap section">
          <h2>How it works</h2>
          <p>Keep your existing scheduler. Add one request to the end of your job.</p>
          <ol className="steps">
            <li>
              <h3>Create a monitor</h3>
              <p>Name the job, set its expected interval, and choose a grace period.</p>
              <dl className="sample">
                <div><dt>Job</dt><dd>Database Backup</dd></div>
                <div><dt>Interval</dt><dd>5 minutes</dd></div>
                <div><dt>Grace period</dt><dd>1 minute</dd></div>
              </dl>
            </li>
            <li>
              <h3>Send a heartbeat</h3>
              <p>Use <code>&amp;&amp;</code> to send the signal only after your script exits successfully.</p>
              <pre className="sample terminal"><code translate="no">{'./backup.sh && curl -fsS -X POST \\\n  "https://example.com/api/heartbeat/YOUR_TOKEN"'}</code></pre>
            </li>
            <li>
              <h3>Track health</h3>
              <p>After grace expires, a missed signal opens an incident. The next heartbeat resolves it.</p>
              <ul className="sample events">
                <li><CircleCheck aria-hidden="true" className="healthy" />Heartbeat received</li>
                <li><CircleMinus aria-hidden="true" className="down" />Missed signal, monitor down</li>
                <li><CircleCheck aria-hidden="true" className="healthy" />Next heartbeat, job recovers</li>
              </ul>
            </li>
          </ol>
        </section>
        <section id="features" className="wrap section">
          <h2>Monitoring features</h2>
          <ul>{features.map(([Icon, title, description]) => (
            <li key={title}><Icon aria-hidden="true" className="text-primary" /><h3>{title}</h3><p>{description}</p></li>
          ))}</ul>
        </section>
        <section className="final">
          <h2>Start monitoring your scheduled jobs.</h2>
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
