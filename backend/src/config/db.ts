import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, type Db } from "mongodb";
import { ensureSrvDnsServers, withSrvDnsFallback } from "./mongo-dns.ts";

dotenv.config({
  path: new URL("../../.env", import.meta.url),
  quiet: true,
});

const DEFAULT_DB_NAME = "cron_job_monitor";

const rawUri = process.env.MONGODB_URL?.trim();
if (!rawUri) {
  throw new Error("MONGODB_URL is not defined in environment variables.");
}
const uri: string = rawUri;

const dbName = process.env.MONGODB_DB_NAME?.trim() || DEFAULT_DB_NAME;

if (uri.startsWith("mongodb+srv://")) {
  ensureSrvDnsServers();
}

/**
 * Dedicated native MongoClient and Db instances used exclusively by Better Auth.
 */
export const authClient: MongoClient = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

export const authDb: Db = authClient.db(dbName);

let isConnected = false;
let connectPromise: Promise<Db> | null = null;

/**
 * Connects the dedicated native MongoDB client for Better Auth.
 */
export async function connectAuthDB(): Promise<Db> {
  if (isConnected) {
    return authDb;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    try {
      await withSrvDnsFallback(uri, async () => {
        await authClient.connect();
        await authClient.db("admin").command({ ping: 1 });
      });

      isConnected = true;
      console.log(`Connected Better Auth MongoClient (database: ${dbName})`);
      return authDb;
    } catch (error) {
      isConnected = false;
      await authClient.close().catch(() => {});
      throw error;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * Pings the MongoDB Atlas deployment using Better Auth's native MongoClient.
 */
export async function pingAuthDB(): Promise<boolean> {
  if (!isConnected) {
    return false;
  }

  try {
    await authClient.db("admin").command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Gracefully closes Better Auth's native MongoDB client.
 */
export async function disconnectAuthDB(): Promise<void> {
  if (!isConnected && !connectPromise) {
    return;
  }

  try {
    await authClient.close();
    console.log("Disconnected Better Auth MongoClient");
  } finally {
    isConnected = false;
    connectPromise = null;
  }
}
