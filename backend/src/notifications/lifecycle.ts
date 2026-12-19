import type { Db } from "mongodb";
import { readConfig } from "./config.ts";
import { createDispatcher } from "./dispatcher.ts";
import { emailHandler } from "./email/handler.ts";
import { smtpProvider } from "./email/smtp.ts";
import { createProducer, setPublisher, verifiedOwner } from "./producer.ts";
import { openQueue } from "./queue.ts";

let close: (() => Promise<void>) | undefined;
let stopping: Promise<void> | undefined;

export function startNotifications(db: Db) {
  if (close || stopping) return;
  try {
    const config = readConfig(process.env);
    if (!config) {
      console.info("Notifications disabled");
      return;
    }
    const provider = smtpProvider(config);
    try {
      const dispatch = createDispatcher(new Map([["email", emailHandler(provider, config.FRONTEND_URL)]]));
      const runtime = openQueue(config, dispatch);
      setPublisher(createProducer(verifiedOwner(db), runtime.enqueue));
      close = async () => {
        try {
          await runtime.close();
        } finally {
          provider.close?.();
        }
      };
      console.info("Notification worker starting");
    } catch (error) {
      provider.close?.();
      throw error;
    }
  } catch {
    console.error("Notifications unavailable: check configuration and queue setup");
  }
}

export async function stopNotifications() {
  if (stopping) return stopping;
  if (!close) return;
  setPublisher();
  stopping = close().catch(() => console.error("Notification shutdown failed")).finally(() => {
    close = undefined;
    stopping = undefined;
    console.info("Notification worker stopped");
  });
  return stopping;
}
