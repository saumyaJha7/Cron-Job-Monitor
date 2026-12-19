import type { NotificationEvent } from "../events.ts";

type Incident = Extract<NotificationEvent, { event: "incident" }>;
type Recovery = Extract<NotificationEvent, { event: "recovery" }>;

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function utc(value: string) {
  return value.replace("T", " ").replace("Z", " UTC");
}

function message(data: NotificationEvent["data"], origin: string, status: string, summary: string, extra: string[]) {
  const name = data.monitorName.replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim();
  const subject = `[${status}] ${name}`;
  const link = new URL("/monitors/" + data.monitorId, origin).href;
  const details = [
    "Expected interval: " + data.interval + " s",
    "Grace period: " + data.gracePeriod + " s",
    "Incident detected: " + utc(data.incidentStartedAt),
    ...extra,
  ];
  return {
    subject,
    text: [subject, summary, details.join("\n"), "Open monitor details: " + link].join("\n\n"),
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#172033"><small>Cron Job Monitor</small>
<h2>${escape(subject)}</h2><p>${escape(summary)}</p><p>${details.map(escape).join("<br>")}</p>
<a href="${escape(link)}">Open monitor details</a></div>`,
  };
}

export function incidentEmail({ data }: Incident, origin: string) {
  return message(data, origin, "DOWN", "No heartbeat arrived within the expected interval and grace period.", []);
}

export function recoveryEmail({ data }: Recovery, origin: string) {
  const seconds = (Date.parse(data.incidentResolvedAt) - Date.parse(data.incidentStartedAt)) / 1000;
  return message(data, origin, "RECOVERED", "A new heartbeat arrived. The monitor has recovered.", [
    "Recovered: " + utc(data.incidentResolvedAt),
    "Detected downtime: " + seconds + " s",
  ]);
}
