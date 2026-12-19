import { expect, test } from "bun:test";
import { createServer } from "node:net";
import { once } from "node:events";
import {
  createMonitorSchema,
  isValidMonitorId,
  MAX_DESC_LENGTH,
  MAX_GRACE_PERIOD_SECONDS,
  MAX_INTERVAL_SECONDS,
  MAX_NAME_LENGTH,
  updateMonitorSchema,
} from "../src/validators/monitor.validator.ts";
import {
  buildOverdueFilter,
  getMonitorCheckIntervalMs,
  isMonitorOverdue,
} from "../src/workers/monitor.worker.ts";
import { normalizeOrigin, redactSensitive } from "../src/utils/redact.ts";
import { generateSecretToken } from "../src/utils/token.ts";
import { readConfig } from "../src/notifications/config.ts";
import { smtpProvider } from "../src/notifications/email/smtp.ts";
import { incidentEmail } from "../src/notifications/email/templates.ts";

test("monitor create and update validation enforces defaults, strict fields, and upper bounds", () => {
  const valid = createMonitorSchema.parse({ name: "  Backup  ", interval: 300 });
  expect(valid).toEqual({
    name: "Backup",
    interval: 300,
    gracePeriod: 60,
    notificationsEnabled: true,
  });

  // Exact boundary maximums are allowed
  expect(
    createMonitorSchema.safeParse({
      name: "a".repeat(MAX_NAME_LENGTH),
      desc: "b".repeat(MAX_DESC_LENGTH),
      interval: MAX_INTERVAL_SECONDS,
      gracePeriod: MAX_GRACE_PERIOD_SECONDS,
      notificationsEnabled: false,
    }).success,
  ).toBe(true);

  const invalidCreates: unknown[] = [
    {},
    { name: "", interval: 300 },
    { name: "   ", interval: 300 },
    { name: "a".repeat(MAX_NAME_LENGTH + 1), interval: 300 },
    { name: "Job", desc: "b".repeat(MAX_DESC_LENGTH + 1), interval: 300 },
    { name: "Job", interval: 0 },
    { name: "Job", interval: -10 },
    { name: "Job", interval: 1.5 },
    { name: "Job", interval: "300" },
    { name: "Job", interval: 1e13 },
    { name: "Job", interval: MAX_INTERVAL_SECONDS + 1 },
    { name: "Job", interval: 300, gracePeriod: -1 },
    { name: "Job", interval: 300, gracePeriod: 0.5 },
    { name: "Job", interval: 300, gracePeriod: MAX_GRACE_PERIOD_SECONDS + 1 },
    { name: "Job", interval: 300, userId: "spoofed" },
    { name: "Job", interval: 300, status: "healthy" },
    { name: "Job", interval: 300, secretToken: "a".repeat(64) },
    { name: "Job", interval: 300, to: "attacker@example.invalid" },
  ];
  for (const input of invalidCreates) {
    expect(createMonitorSchema.safeParse(input).success).toBe(false);
  }

  expect(updateMonitorSchema.safeParse({}).success).toBe(false);
  expect(updateMonitorSchema.safeParse({ name: "Renamed" }).success).toBe(true);
  expect(updateMonitorSchema.safeParse({ interval: 1e13 }).success).toBe(false);
  expect(updateMonitorSchema.safeParse({ statusChangedAt: new Date() }).success).toBe(false);
  expect(updateMonitorSchema.safeParse({ secretToken: "x" }).success).toBe(false);
  expect(isValidMonitorId("507f1f77bcf86cd799439011")).toBe(true);
  expect(isValidMonitorId("abcdefghijkl")).toBe(false);
  expect(isValidMonitorId("not-an-id")).toBe(false);
});

test("overdue evaluation enforces strict greater-than boundary and zero grace period", () => {
  const lastPingedAt = new Date("2026-01-01T10:00:00.000Z");
  const monitor = { status: "healthy", lastPingedAt, interval: 300, gracePeriod: 60 };

  expect(isMonitorOverdue(monitor, new Date("2026-01-01T10:04:59.000Z"))).toBe(false);
  expect(isMonitorOverdue(monitor, new Date("2026-01-01T10:05:00.000Z"))).toBe(false);
  expect(isMonitorOverdue(monitor, new Date("2026-01-01T10:05:59.000Z"))).toBe(false);
  expect(isMonitorOverdue(monitor, new Date("2026-01-01T10:06:00.000Z"))).toBe(false);
  expect(isMonitorOverdue(monitor, new Date("2026-01-01T10:06:01.000Z"))).toBe(true);

  const zeroGrace = { ...monitor, gracePeriod: 0 };
  expect(isMonitorOverdue(zeroGrace, new Date("2026-01-01T10:05:00.000Z"))).toBe(false);
  expect(isMonitorOverdue(zeroGrace, new Date("2026-01-01T10:05:01.000Z"))).toBe(true);

  expect(isMonitorOverdue({ ...monitor, status: "pending", lastPingedAt: null }, new Date("2026-01-01T12:00:00.000Z"))).toBe(false);
  expect(isMonitorOverdue({ ...monitor, status: "down" }, new Date("2026-01-01T12:00:00.000Z"))).toBe(false);

  const now = new Date("2026-01-01T10:06:01.000Z");
  const filter = buildOverdueFilter(now);
  expect(filter.status).toBe("healthy");
  expect(filter.lastPingedAt).toEqual({ $ne: null });
  expect(filter.$expr).toEqual({
    $gt: [
      now,
      { $add: ["$lastPingedAt", { $multiply: [{ $add: ["$interval", "$gracePeriod"] }, 1000] }] },
    ],
  });
});

test("MONITOR_CHECK_INTERVAL_MS validates positive 32-bit timer range", () => {
  const prev = process.env.MONITOR_CHECK_INTERVAL_MS;
  try {
    delete process.env.MONITOR_CHECK_INTERVAL_MS;
    expect(getMonitorCheckIntervalMs()).toBe(10_000);
    process.env.MONITOR_CHECK_INTERVAL_MS = "1500";
    expect(getMonitorCheckIntervalMs()).toBe(1500);
    for (const bad of ["", "0", "-5", "10.5", "abc", "2147483648"]) {
      process.env.MONITOR_CHECK_INTERVAL_MS = bad;
      expect(() => getMonitorCheckIntervalMs()).toThrow();
    }
  } finally {
    if (prev === undefined) delete process.env.MONITOR_CHECK_INTERVAL_MS;
    else process.env.MONITOR_CHECK_INTERVAL_MS = prev;
  }
});

test("log redaction, origin normalization, token generation and subject trimming", () => {
  const token = generateSecretToken();
  const token2 = generateSecretToken();
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  expect(token).not.toBe(token2);

  expect(redactSensitive(`POST /api/heartbeat/${token} failed`)).toBe("POST /api/heartbeat/[REDACTED] failed");
  expect(redactSensitive("uri=mongodb+srv://user:pass@cluster.example/db")).toBe("uri=[REDACTED_URI]");
  expect(redactSensitive("redis=rediss://default:secret@cache.example:6379")).toBe("redis=[REDACTED_URI]");

  expect(normalizeOrigin("https://app.example.com/")).toBe("https://app.example.com");
  expect(normalizeOrigin("  http://localhost:5173///  ")).toBe("http://localhost:5173");
  expect(normalizeOrigin("")).toBe("");

  const mail = incidentEmail(
    {
      event: "incident",
      data: {
        monitorId: "a".repeat(24),
        incidentId: "b".repeat(24),
        monitorName: "Nightly Job\r\n  ",
        interval: 300,
        gracePeriod: 60,
        incidentStartedAt: "2026-01-01T00:00:00.000Z",
      },
    },
    "https://example.invalid",
  );
  expect(mail.subject).toBe("[DOWN] Nightly Job");
});

test("SMTP provider accepts case-normalized recipient addresses", async () => {
  const server = createServer((socket) => {
    let buffer = "";
    let inData = false;
    socket.write("220 localhost ESMTP stub\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      while (buffer.includes("\r\n")) {
        const idx = buffer.indexOf("\r\n");
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 2.0.0 OK queued\r\n");
          }
          continue;
        }
        const upper = line.toUpperCase();
        if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
          socket.write("250-localhost\r\n250 AUTH PLAIN LOGIN\r\n");
        } else if (upper.startsWith("AUTH")) {
          socket.write("235 2.7.0 Authentication successful\r\n");
        } else if (upper.startsWith("MAIL FROM") || upper.startsWith("RCPT TO")) {
          socket.write("250 2.1.0 OK\r\n");
        } else if (upper === "DATA") {
          inData = true;
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (upper === "QUIT") {
          socket.end("221 Bye\r\n");
        } else {
          socket.write("250 OK\r\n");
        }
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing local port");

  const config = readConfig({
    NOTIFICATIONS_ENABLED: "true",
    REDIS_URL: "redis://127.0.0.1:6379",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(address.port),
    SMTP_SECURE: "false",
    SMTP_REQUIRE_TLS: "false",
    SMTP_USER: "test",
    SMTP_PASS: "example",
    SMTP_FROM: "alerts@example.invalid",
    FRONTEND_URL: "http://localhost:5173",
  })!;
  const provider = smtpProvider(config);
  try {
    await expect(
      provider.send({
        to: "Owner@Example.INVALID",
        subject: "[DOWN] Test",
        text: "text",
        html: "<p>html</p>",
      }),
    ).resolves.toBeUndefined();
  } finally {
    provider.close?.();
    server.close();
  }
});
