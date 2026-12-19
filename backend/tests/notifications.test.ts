import { test, expect } from "bun:test";
import { readConfig } from "../src/notifications/config.ts";
import { createProducer } from "../src/notifications/producer.ts";
import { createDispatcher, parseJob, type NotificationJob } from "../src/notifications/dispatcher.ts";
import { PermanentFailure, type Transition } from "../src/notifications/events.ts";
import { emailHandler, type EmailProvider } from "../src/notifications/email/handler.ts";
import { createServer } from "node:net";
import { once } from "node:events";
import { smtpProvider, smtpFailure } from "../src/notifications/email/smtp.ts";
import { jobOptions, openQueue } from "../src/notifications/queue.ts";

const env = {
  NOTIFICATIONS_ENABLED: "true", REDIS_URL: "redis://127.0.0.1:6379",
  SMTP_HOST: "smtp.example.invalid", SMTP_USER: "test", SMTP_PASS: "example",
  SMTP_FROM: "alerts@example.invalid", FRONTEND_URL: "https://example.invalid",
};
const config = readConfig(env)!;
const owner = { email: "owner@example.invalid", emailVerified: true };
const data = {
  monitorId: "a".repeat(24), incidentId: "b".repeat(24),
  monitorName: "<Backup> & 'test'\r\nBcc: injected", interval: 300, gracePeriod: 60,
  incidentStartedAt: "2026-01-01T00:00:00.000Z",
};
const incident: Transition = { event: "incident", data, ownerId: "private", enabled: true };
const recovery: Transition = {
  ...incident, event: "recovery", data: { ...data, incidentResolvedAt: "2026-01-01T00:01:03.750Z" },
};

async function snapshot(transition: Transition = incident) {
  const jobs: NotificationJob[] = [];
  await createProducer(async id => id === "private" ? owner : null, async job => { jobs.push(job); })(transition);
  expect(jobs).toHaveLength(1);
  return jobs[0]!;
}

test("configuration defaults, TLS and retention", () => {
  expect(readConfig({})).toBeNull();
  expect(config.NOTIFICATION_WORKER_CONCURRENCY).toBe(5);
  expect(jobOptions(config)).toEqual({
    attempts: 5, backoff: { type: "exponential", delay: 10000 },
    removeOnComplete: { age: 604800, count: 10000 }, removeOnFail: { age: 2592000, count: 5000 },
  });
  for (const invalid of [
    { REDIS_URL: "http://localhost" }, { SMTP_PORT: "465" }, { SMTP_PORT: "65536" },
    { SMTP_REQUIRE_TLS: "false" }, { NOTIFICATIONS_ENABLED: "yes" }, { SMTP_PASS: "" },
    { FRONTEND_URL: "javascript:alert(1)" }, { NOTIFICATION_MAX_ATTEMPTS: "0" },
  ]) expect(() => readConfig({ ...env, ...invalid })).toThrow();
  expect(readConfig({ ...env, REDIS_URL: "rediss://example.invalid", SMTP_PORT: "465", SMTP_SECURE: "true" })?.SMTP_SECURE).toBe(true);
});

test("producer skips ineligible recipients, contains lookup and queue failures", async () => {
  let attempts = 0;
  const enqueue = async () => { attempts++; throw Error("offline"); };
  for (const user of [null, { ...owner, emailVerified: false }, { ...owner, email: "" }]) {
    await createProducer(async () => user, enqueue)(incident);
  }
  await createProducer(async () => owner, enqueue)({ ...incident, enabled: false });
  await createProducer(async () => { throw Error(); }, enqueue)(incident);
  expect(attempts).toBe(0);
  await createProducer(async () => owner, enqueue)(incident);
  expect(attempts).toBe(1);
});

test("validated, minimal snapshots, delivery routing and safe multipart content", async () => {
  const down = await snapshot();
  const up = await snapshot(recovery);
  expect(down).toEqual({
    version: 1, eventId: data.incidentId + "-incident-email", occurredAt: data.incidentStartedAt,
    transition: { event: "incident", data }, channel: "email", channelData: { to: owner.email },
  });
  expect(up.eventId).toBe(data.incidentId + "-recovery-email");
  expect(up.occurredAt).toBe(recovery.data.incidentResolvedAt);
  const sent: Parameters<EmailProvider["send"]>[0][] = [];
  const handler = emailHandler({ send: async message => { sent.push(message); } }, env.FRONTEND_URL);
  const dispatch = createDispatcher(new Map([["email", handler]]));
  await dispatch(down);
  await dispatch(up);
  expect(sent[0]!.subject).toStartWith("[DOWN]");
  expect(sent[1]!.subject).toStartWith("[RECOVERED]");
  expect(sent[1]!.text).toContain("Detected downtime: 63.75 s");
  for (const mail of sent) {
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.to).toBe(owner.email);
    expect(mail.html).toContain("&lt;Backup&gt; &amp; &#39;test&#39;");
    expect(mail.html).toContain(env.FRONTEND_URL + "/monitors/" + data.monitorId);
    expect(mail.text).toContain("UTC");
    expect(JSON.stringify(mail)).not.toContain("/heartbeat/");
  }
  for (const bad of [{ ...down, version: 2 }, { ...up, transition: { event: "recovery", data } },
    { ...down, transition: { event: "incident", data: { ...data, secretToken: "private" } } }]) {
    expect(() => parseJob(bad)).toThrow(PermanentFailure);
  }
  await expect(dispatch({ ...down, channel: "other" })).rejects.toThrow(PermanentFailure);
  await expect(dispatch({ ...down, channelData: { to: "invalid" } })).rejects.toThrow(PermanentFailure);
  const broken = emailHandler({ send: async () => { throw Error("offline"); } }, env.FRONTEND_URL);
  await expect(broken(down.transition, down.channelData)).rejects.toThrow("offline");
});

test("only clear recipient failures bypass retry", () => {
  const err = { command: "RCPT TO", responseCode: 550, response: "550 5.1.1 unknown" };
  expect(smtpFailure(err)).toBeInstanceOf(PermanentFailure);
  for (const e of [Error("timeout"), { ...err, command: "AUTH" }, { ...err, responseCode: 451 },
    { ...err, response: "550 policy" }]) expect(smtpFailure(e)).not.toBeInstanceOf(PermanentFailure);
});

test("unavailable SMTP is retryable and provider details stay private", async () => {
  const server = createServer(socket => socket.end("421 private service unavailable\r\n"));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing local port");
  const provider = smtpProvider({ ...config, SMTP_HOST: "127.0.0.1", SMTP_PORT: address.port });
  try {
    await expect(emailHandler(provider, env.FRONTEND_URL)(
      (await snapshot()).transition, { to: owner.email },
    )).rejects.toThrow(/^SMTP delivery failed$/);
  } finally {
    provider.close?.();
    server.close();
  }
});

test("offline Redis rejects promptly and closes before first readiness", async () => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  server.close();
  await once(server, "close");
  if (!address || typeof address === "string") throw Error("Missing local port");
  const runtime = openQueue({
    ...config, REDIS_URL: "redis://127.0.0.1:" + address.port,
  }, async () => {}, "test-" + crypto.randomUUID());
  try {
    await Bun.sleep(150);
    await expect(runtime.enqueue(await snapshot())).rejects.toThrow("Redis unavailable");
  } finally {
    await runtime.close();
  }
}, 4000);

test.skipIf(!process.env.TEST_REDIS_URL)("real BullMQ duplicate, retry, invalid, exhaustion and drain", async () => {
  const down = await snapshot();
  const up = await snapshot(recovery);
  const attempts = new Map<string, number>();
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const runtime = openQueue({
    ...config, REDIS_URL: process.env.TEST_REDIS_URL!, NOTIFICATION_BACKOFF_MS: 40,
    NOTIFICATION_MAX_ATTEMPTS: 3, NOTIFICATION_WORKER_CONCURRENCY: 2,
  }, async job => {
    const count = (attempts.get(job.eventId) ?? 0) + 1;
    attempts.set(job.eventId, count);
    if (job.eventId === up.eventId) throw Error("sensitive");
    if (job.eventId === down.eventId && count === 1) throw Error("temporary");
    if (job.eventId !== down.eventId) {
      started.resolve();
      await release.promise;
    }
  }, "test-" + crypto.randomUUID());
  const { queue, worker, enqueue } = runtime;
  async function waitFor(id: string, state: string) {
    for (let i = 0; i < 120; i++) {
      const job = await queue.getJob(id);
      if (job && await job.getState() === state) return job;
      await Bun.sleep(50);
    }
    throw Error("Expected " + state);
  }
  try {
    await Promise.all([queue.waitUntilReady(), worker.waitUntilReady()]);
    expect(worker.concurrency).toBe(2);
    await enqueue(down);
    await enqueue(down);
    await waitFor(down.eventId, "completed");
    await enqueue(down);
    await enqueue(up);
    expect((await waitFor(up.eventId, "failed")).failedReason).not.toContain("sensitive");
    expect(attempts.get(up.eventId)).toBe(3);
    expect(attempts.get(down.eventId)).toBe(2);
    const invalid = await queue.add("deliver", down, { jobId: "mismatch" });
    expect((await waitFor(invalid.id!, "failed")).attemptsMade).toBe(1);
    const other = await snapshot({ ...incident, data: { ...data, incidentId: "c".repeat(24) } });
    await enqueue(other);
    await started.promise;
    const closing = worker.close();
    await Bun.sleep(50);
    expect(worker.isRunning()).toBe(true);
    release.resolve();
    await closing;
    await waitFor(other.eventId, "completed");
  } finally {
    release.resolve();
    try { await queue.obliterate({ force: true }); } finally { await runtime.close(); }
  }
}, 20000);
