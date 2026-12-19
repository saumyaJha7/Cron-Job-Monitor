import { startNotifications, stopNotifications } from "./notifications/lifecycle.ts";
import dotenv from "dotenv";
import app from "./app.ts";
import { Incident } from "./models/incident.model.ts";
import { authDb, connectAuthDB, disconnectAuthDB } from "./config/db.ts";
import { connectMongoose, disconnectMongoose } from "./config/mongoose.ts";
import {
  getMonitorCheckIntervalMs,
  startMonitorWorker,
  stopMonitorWorker,
} from "./workers/monitor.worker.ts";

dotenv.config({
  path: new URL("../.env", import.meta.url),
  quiet: true,
});

const port = Number(process.env.PORT) || 3000;
const SHUTDOWN_TIMEOUT_MS = 40_000;

async function startServer(): Promise<void> {
  getMonitorCheckIntervalMs();
  await Promise.all([connectAuthDB(), connectMongoose()]);
  // Wait for both indexes before accepting transitions.
  await Incident.init();

  const server = app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });

  startNotifications(authDb);
  startMonitorWorker();

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${signal}, shutting down...`);

    const forceTimer = setTimeout(() => {
      console.error("Graceful shutdown timed out; forcing exit.");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    const closeHttpServer = new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });

    await Promise.allSettled([stopMonitorWorker(), closeHttpServer]);
    await stopNotifications();
    await Promise.allSettled([disconnectAuthDB(), disconnectMongoose()]);
    clearTimeout(forceTimer);
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer().catch(async (error) => {
  console.error("Failed to start server:", error);
  await Promise.allSettled([
    stopNotifications(),
    stopMonitorWorker(),
    disconnectAuthDB(),
    disconnectMongoose(),
  ]);
  process.exit(1);
});
