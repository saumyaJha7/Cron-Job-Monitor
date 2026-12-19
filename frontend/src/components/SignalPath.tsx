import { Terminal } from "lucide-react";

// Trace geometry is illustrative. Only authenticated history uses recorded events.
function Traces() {
  return (
    <g fill="none" stroke="#383838">
      <path d="M0 140H115M0 120H76L108 88H204L246 130H440M0 160H88L134 206H250L304 152H440" />
      <path d="M64 48H248L318 118H440M136 32H276L350 106H440M150 236H280L352 164H440" />
      <path d="M200 256H304L384 176H440M310 18L384 92H440M390 24V60L460 130M332 260L466 126" />
      <path d="M78 188H188L218 218M64 78H202L242 118H298M110 60H236L270 94" strokeDasharray="3 4" />
      {[[64,48],[136,32],[150,236],[200,256],[310,18],[390,24],[332,260],[270,94],[218,218]].map(([x,y]) =>
        <circle key={x} cx={x} cy={y} r="3" fill="#111" stroke="#737373" />)}
    </g>
  );
}

export function SignalPath() {
  return (
    <figure className="circuit">
      <svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 1000 280" aria-hidden="true">
        <defs>
          <linearGradient id="rim" x2=".8" y2="1">
            <stop stopColor="#fff"/><stop offset=".3" stopColor="#555"/>
            <stop offset=".67" stopColor="#292929"/><stop offset="1" stopColor="#aaa"/>
          </linearGradient>
          <linearGradient id="die" x2=".55" y2="1">
            <stop stopColor="#383838"/><stop offset=".8" stopColor="#101010"/>
          </linearGradient>
          <pattern id="pins" width="9" height="12" patternUnits="userSpaceOnUse">
            <rect width="5" height="12" rx="1" fill="url(#rim)" />
          </pattern>
        </defs>
        <Traces />
        <g transform="translate(1000 0) scale(-1 1)"><Traces /></g>
        <g fill="none" strokeWidth="2" strokeLinejoin="round">
          <path d="M175 140H440" stroke="#aaa"/>
          <path d="M560 140H630L642 128L652 151L665 94L681 176L693 130L702 140H830" stroke="var(--line)" />
        </g>
        <circle cx="326" cy="140" r="4" fill="white" className="packet"/>
        <circle cx="749" cy="140" r="4" fill="var(--line)"/>
        <g transform="translate(500 140)">
          {[0,90,180,270].map(angle => (
            <rect key={angle} transform={`rotate(${angle})`} x="-45" y="-74" width="90" height="18" fill="url(#pins)" />
          ))}
          <rect x="-62" y="-62" width="124" height="124" rx="19" fill="#090909" stroke="#595959" />
          <rect x="-56" y="-56" width="112" height="112" rx="15" fill="url(#die)" stroke="url(#rim)" strokeWidth="2"/>
          <rect x="-50" y="-50" width="100" height="100" rx="11" fill="none" stroke="#454545"/>
          <path d="M-32 2H-16L-6-26 7 26 15 2H32" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
        </g>
      </svg>
      <div className="node origin"><Terminal size={17} aria-hidden="true"/><code translate="no">backup.sh</code></div>
      <span className="wire-label">HTTP POST</span>
      <span className="chip-label">Cron Job Monitor</span>
      <div className="node result"><span className="health healthy">Healthy</span></div>
      <figcaption className="sr-only">The scheduled script sends a heartbeat by HTTP POST. Cron Job Monitor receives it and marks the monitor healthy.</figcaption>
    </figure>
  );
}
