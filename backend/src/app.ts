import { pingDB } from "./config/db.ts";

/**
 * Core HTTP request handler for the backend application.
 */
export const app = {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === "GET" && url.pathname === "/") {
      return Response.json({
        name: "cron-job-monitoring-system",
        status: "ok",
      });
    }

    if (req.method === "GET" && url.pathname === "/health") {
      const dbConnected = await pingDB();
      return Response.json(
        {
          status: dbConnected ? "ok" : "error",
          database: dbConnected ? "connected" : "disconnected",
        },
        { status: dbConnected ? 200 : 503 },
      );
    }

    return Response.json({ error: "Not Found" }, { status: 404 });
  },
};

export default app;
