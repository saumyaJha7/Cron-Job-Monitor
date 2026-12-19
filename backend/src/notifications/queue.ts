import { Queue, type JobsOptions } from "bullmq";
import { Redis } from "ioredis";
import type { NotificationConfig } from "./config.ts";
import type { NotificationJob } from "./dispatcher.ts";
import { createWorker, queueName, type Dispatch } from "./worker.ts";

export function jobOptions(config: NotificationConfig): JobsOptions {
  return {
    attempts: config.NOTIFICATION_MAX_ATTEMPTS,
    backoff: { type: "exponential", delay: config.NOTIFICATION_BACKOFF_MS },
    removeOnComplete: { age: 604800, count: 10000 },
    removeOnFail: { age: 2592000, count: 5000 },
  };
}

async function bounded<T>(operation: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Notification timeout")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function openQueue(config: NotificationConfig, dispatch: Dispatch, prefix = "bull") {
  let lastWarning = 0;
  function warn() {
    if (Date.now() - lastWarning > 30000) {
      lastWarning = Date.now();
      console.error("Notification queue connection or worker error");
    }
  }

  const producer = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: 1, connectTimeout: 1500, commandTimeout: 1500,
    enableOfflineQueue: false, autoResendUnfulfilledCommands: false,
  }).on("error", warn);
  const consumer = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null, autoResendUnfulfilledCommands: false }).on("error", warn);
  try {
    const queue = new Queue<NotificationJob>(queueName, {
      connection: producer, prefix, defaultJobOptions: jobOptions(config),
    }).on("error", warn);
    const worker = createWorker(consumer, prefix, config.NOTIFICATION_WORKER_CONCURRENCY, dispatch);
    worker.on("error", warn);
    let ready = false;
    worker.on("ready", () => { ready = true; });
    return {
      queue, worker,
      async enqueue(job: NotificationJob) {
        if (producer.status !== "ready") throw new Error("Redis unavailable");
        await bounded(queue.add("deliver", job, { jobId: job.eventId }), 2000);
      },
      async close() {
        try {
          // Before the first connection, graceful close can itself wait for Redis.
          await bounded(Promise.all([worker.close(!ready), queue.close()]), 25000);
        } catch {
          console.warn("Notification drain incomplete");
          void worker.disconnect().catch(warn);
        } finally {
          producer.disconnect();
          consumer.disconnect();
        }
      },
    };
  } catch (error) {
    producer.disconnect();
    consumer.disconnect();
    throw error;
  }
}
