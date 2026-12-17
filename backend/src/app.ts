import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { toNodeHandler } from "better-auth/node";
import { getAuth } from "./config/auth.ts";
import { pingDB } from "./config/db.ts";
import userRouter from "./routes/user.routes.ts";

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const rawValues = [
    process.env.CLIENT_ORIGIN,
    process.env.BETTER_AUTH_TRUSTED_ORIGINS,
  ];

  for (const raw of rawValues) {
    if (!raw) {
      continue;
    }
    for (const origin of raw.split(",")) {
      const trimmed = origin.trim();
      if (trimmed) {
        origins.add(trimmed);
      }
    }
  }

  return origins;
}

/**
 * Builds and configures the Express application after database and Better Auth
 * initialization have completed.
 */
export function createApp(): Express {
  const app = express();
  const authHandler = toNodeHandler(getAuth());

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && getAllowedOrigins().has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization",
      );

      if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
    }

    next();
  });

  // Mount Better Auth before express.json() so it can parse raw request bodies.
  app.all("/api/auth{/*splat}", (req, res, next) => {
    Promise.resolve(authHandler(req, res)).catch(next);
  });

  app.use(express.json());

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

  app.use("/api", userRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not Found" });
  });

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error("Unhandled request error:", err);

      if (res.headersSent) {
        return;
      }

      const statusCode =
        typeof err === "object" &&
        err !== null &&
        "statusCode" in err &&
        typeof err.statusCode === "number"
          ? err.statusCode
          : 500;

      const message =
        statusCode < 500 && err instanceof Error
          ? err.message
          : "Internal Server Error";

      res.status(statusCode).json({ error: message });
    },
  );

  return app;
}
