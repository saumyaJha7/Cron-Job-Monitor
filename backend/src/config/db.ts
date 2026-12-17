import dns from "node:dns";
import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config({
  path: new URL("../../.env", import.meta.url),
  quiet: true,
});

const DEFAULT_DB_NAME = "cron_job_monitor";
const LOOPBACK_DNS_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);
const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

let connectPromise: Promise<mongoose.mongo.Db> | null = null;

/**
 * Ensures non-loopback DNS servers are configured before `mongodb+srv://` SRV/TXT lookups.
 * On Windows, Node/Bun's c-ares resolver may default to `127.0.0.1`, causing `querySrv ECONNREFUSED`.
 */
function ensureSrvDnsServers(): void {
  const customServers = process.env.DNS_SERVERS?.split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (customServers && customServers.length > 0) {
    dns.setServers(customServers);
    return;
  }

  const currentServers = dns.getServers();
  const hasOnlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((server) => LOOPBACK_DNS_HOSTS.has(server));

  if (hasOnlyLoopback) {
    dns.setServers(FALLBACK_DNS_SERVERS);
  }
}

function isSrvRefusedError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const dnsError = error as { code?: unknown; syscall?: unknown };
  return (
    dnsError.code === "ECONNREFUSED" &&
    (dnsError.syscall === "querySrv" || dnsError.syscall === "queryTxt")
  );
}

async function openMongooseConnection(
  uri: string,
  dbName: string,
): Promise<mongoose.mongo.Db> {
  try {
    await mongoose.connect(uri, {
      dbName,
      serverApi: {
        version: mongoose.mongo.ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error(
        "Mongoose connected, but native Db instance is unavailable.",
      );
    }

    await mongoose.connection.getClient().db("admin").command({ ping: 1 });
    return db;
  } catch (error) {
    await mongoose.disconnect().catch(() => {});
    throw error;
  }
}

/**
 * Establishes and caches a centralized Mongoose connection to MongoDB Atlas
 * with Stable API v1 enabled.
 */
export async function connectDB(): Promise<mongoose.mongo.Db> {
  if (
    mongoose.connection.readyState === mongoose.ConnectionStates.connected &&
    mongoose.connection.db
  ) {
    return mongoose.connection.db;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = process.env.MONGODB_URL?.trim();
  if (!uri) {
    throw new Error("MONGODB_URL is not defined in environment variables.");
  }

  const dbName = process.env.MONGODB_DB_NAME?.trim() || DEFAULT_DB_NAME;

  connectPromise = (async () => {
    if (uri.startsWith("mongodb+srv://")) {
      ensureSrvDnsServers();
    }

    try {
      let db: mongoose.mongo.Db;
      try {
        db = await openMongooseConnection(uri, dbName);
      } catch (error) {
        if (isSrvRefusedError(error) && !process.env.DNS_SERVERS?.trim()) {
          dns.setServers(FALLBACK_DNS_SERVERS);
          db = await openMongooseConnection(uri, dbName);
        } else {
          throw error;
        }
      }

      console.log(`Connected to MongoDB Atlas via Mongoose (database: ${dbName})`);
      return db;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * Returns the active native MongoDB Db instance backed by Mongoose.
 */
export function getDB(): mongoose.mongo.Db {
  if (
    mongoose.connection.readyState !== mongoose.ConnectionStates.connected ||
    !mongoose.connection.db
  ) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return mongoose.connection.db;
}

/**
 * Returns the shared native MongoClient instance managed by Mongoose.
 */
export function getClient(): mongoose.mongo.MongoClient {
  if (
    mongoose.connection.readyState !== mongoose.ConnectionStates.connected ||
    !mongoose.connection.db
  ) {
    throw new Error("MongoClient not initialized. Call connectDB() first.");
  }
  return mongoose.connection.getClient();
}

/**
 * Pings the MongoDB Atlas deployment via the shared Mongoose MongoClient.
 */
export async function pingDB(): Promise<boolean> {
  if (
    mongoose.connection.readyState !== mongoose.ConnectionStates.connected ||
    !mongoose.connection.db
  ) {
    return false;
  }

  try {
    await mongoose.connection.getClient().db("admin").command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Gracefully closes the centralized Mongoose connection.
 */
export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.disconnected) {
    return;
  }

  try {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB Atlas");
  } finally {
    connectPromise = null;
  }
}
