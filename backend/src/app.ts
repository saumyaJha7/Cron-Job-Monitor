import express from "express";
import { pingDB } from "./config/db.ts";

const app = express();

app.get("/", (_req, res) => {
  res.json({
    name: "cron-job-monitoring-system",
    status: "ok",
  });
});

app.get("/health", async (_req, res) => {
  const dbConnected = await pingDB();
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "error",
    database: dbConnected ? "connected" : "disconnected",
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not Found" });
});

export default app;
