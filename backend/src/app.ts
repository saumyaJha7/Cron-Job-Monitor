import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./config/auth.ts";
import { pingAuthDB } from "./config/db.ts";
import { pingMongoose } from "./config/mongoose.ts";
import heartbeatRouter from "./routes/heartbeat.routes.ts";
import monitorRouter from "./routes/monitor.routes.ts";
import userRouter from "./routes/user.routes.ts";
import { normalizeOrigin, redactSensitive } from "./utils/redact.ts";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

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
      const normalized = normalizeOrigin(origin);
      if (normalized) {
        origins.add(normalized);
      }
    }
  }

  return origins;
}

function getTrustedMutationOrigins(): Set<string> {
  const origins = getAllowedOrigins();
  for (const rawUrl of [
    process.env.BETTER_AUTH_URL,
    process.env.PUBLIC_BASE_URL,
  ]) {
    if (!rawUrl?.trim()) {
      continue;
    }
    try {
      origins.add(new URL(rawUrl.trim()).origin);
    } catch {
      // Ignore malformed env URLs here; route handlers validate when needed.
    }
  }
  return origins;
}

function verifyTrustedOrigin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!MUTATION_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin) {
    if (!getTrustedMutationOrigins().has(origin)) {
      res.status(403).json({
        success: false,
        message: "Forbidden: untrusted request origin.",
      });
      return;
    }
    next();
    return;
  }

  if (req.headers["sec-fetch-site"] === "cross-site") {
    res.status(403).json({
      success: false,
      message: "Forbidden: cross-site request rejected.",
    });
    return;
  }

  next();
}

const app = express();
app.disable("x-powered-by");
const authHandler = toNodeHandler(auth);

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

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
  const [authConnected, mongooseConnected] = await Promise.all([
    pingAuthDB(),
    pingMongoose(),
  ]);
  const allConnected = authConnected && mongooseConnected;

  res.status(allConnected ? 200 : 503).json({
    status: allConnected ? "ok" : "error",
    database: allConnected ? "connected" : "disconnected",
    connections: {
      auth: authConnected ? "connected" : "disconnected",
      mongoose: mongooseConnected ? "connected" : "disconnected",
    },
  });
});

// External heartbeat ingestion does not use session cookies or browser Origin headers.
app.use("/api/heartbeat", heartbeatRouter);

app.use("/api", verifyTrustedOrigin);
app.use("/api", userRouter);
app.use("/api/monitor", monitorRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Not Found",
  });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (
    err instanceof SyntaxError &&
    typeof err === "object" &&
    "status" in err &&
    err.status === 400
  ) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
    });
    return;
  }

  const safeError =
    err instanceof Error
      ? `${err.name}: ${redactSensitive(err.message)}`
      : "Unknown error";
  console.error("Unhandled request error:", safeError);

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

  res.status(statusCode).json({
    success: false,
    message,
  });
});

export default app;
