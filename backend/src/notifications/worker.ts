import { UnrecoverableError, Worker, type Job, type ConnectionOptions } from "bullmq";
import { parseJob, type NotificationJob } from "./dispatcher.ts";
import { identifiers, PermanentFailure } from "./events.ts";

export const queueName = "notifications";

function validated(job: Job<unknown>) {
  const payload = parseJob(job.data);
  if (job.id !== payload.eventId || job.name !== "deliver") throw new PermanentFailure("Invalid job");
  return payload;
}

function context(job?: Job<unknown>) {
  if (!job) return {};
  try {
    const { transition, channel } = validated(job);
    return { ...identifiers(transition, channel), attempt: job.attemptsStarted };
  } catch {
    return { attempt: job.attemptsStarted };
  }
}

export type Dispatch = (payload: NotificationJob) => Promise<void>;

export function createWorker(connection: ConnectionOptions, prefix: string, concurrency: number, dispatch: Dispatch) {
  const worker = new Worker<unknown>(queueName, async job => {
    try {
      const payload = validated(job);
      console.info("Notification processing", context(job));
      await dispatch(payload);
      console.info("Notification accepted by provider", context(job));
    } catch (error) {
      if (error instanceof PermanentFailure) throw new UnrecoverableError("Invalid notification or rejected recipient");
      throw new Error("Notification delivery failed");
    }
  }, { connection, prefix, concurrency, runRetryDelay: 1000 });
  worker.on("ready", () => console.info("Notification worker ready"));
  worker.on("completed", job => console.info("Notification completed", context(job)));
  worker.on("failed", (job, error) => {
    const reason = error instanceof UnrecoverableError ? "unrecoverable"
      : job && job.attemptsMade < (job.opts.attempts ?? 1) ? "retryable" : "attempts exhausted";
    console.error("Notification failed: " + reason, context(job));
  });
  return worker;
}
