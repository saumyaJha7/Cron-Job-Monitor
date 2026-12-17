import dotenv from "dotenv";
import app from "./app.ts";
import { connectDB, disconnectDB } from "./config/db.ts";

dotenv.config({
  path: new URL("../.env", import.meta.url),
  quiet: true,
});

const port = Number(process.env.PORT) || 3000;

async function startServer(): Promise<void> {
  await connectDB();

  const server = Bun.serve({
    port,
    fetch: app.fetch,
  });

  console.log(`Server listening on http://localhost:${server.port}`);

  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${signal}, shutting down...`);
    server.stop();
    await disconnectDB();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer().catch(async (error) => {
  console.error("Failed to start server:", error);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
