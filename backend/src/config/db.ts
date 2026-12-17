import dns from "node:dns";
import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, type Db } from "mongodb";

dotenv.config({
  path: new URL("../../.env", import.meta.url),
  quiet: true,
});

const DEFAULT_DB_NAME = "cron_job_monitor";
const LOOPBACK_DNS_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);
const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

let client: MongoClient | null = null;
let db: Db | null = null;
let connectPromise: Promise<Db> | null = null;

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

async function createAndConnectClient(uri: string): Promise<MongoClient> {
  const mongoClient = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  try {
    await mongoClient.connect();
    await mongoClient.db("admin").command({ ping: 1 });
    return mongoClient;
  } catch (error) {
    await mongoClient.close().catch(() => {});
    throw error;
  }
}

/**
 * Establishes and caches a MongoDB Atlas connection using the official driver
 * with Stable API v1 enabled.
 */
export async function connectDB(): Promise<Db> {
  if (db) {
    return db;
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
      let mongoClient: MongoClient;
      try {
        mongoClient = await createAndConnectClient(uri);
      } catch (error) {
        if (isSrvRefusedError(error) && !process.env.DNS_SERVERS?.trim()) {
          dns.setServers(FALLBACK_DNS_SERVERS);
          mongoClient = await createAndConnectClient(uri);
        } else {
          throw error;
        }
      }

      client = mongoClient;
      db = mongoClient.db(dbName);
      console.log(`Connected to MongoDB Atlas (database: ${dbName})`);
      return db;
    } catch (error) {
      client = null;
      db = null;
      throw error;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * Returns the active MongoDB database instance.
 */
export function getDB(): Db {
  if (!db) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return db;
}

/**
 * Returns the active MongoClient instance.
 */
export function getClient(): MongoClient {
  if (!client) {
    throw new Error("MongoClient not initialized. Call connectDB() first.");
  }
  return client;
}

/**
 * Pings the MongoDB Atlas deployment to verify connectivity.
 */
export async function pingDB(): Promise<boolean> {
  if (!client) {
    return false;
  }

  try {
    await client.db("admin").command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Gracefully closes the MongoDB Atlas connection.
 */
export async function disconnectDB(): Promise<void> {
  if (!client) {
    return;
  }

  try {
    await client.close();
    console.log("Disconnected from MongoDB Atlas");
  } finally {
    client = null;
    db = null;
    connectPromise = null;
  }
}
