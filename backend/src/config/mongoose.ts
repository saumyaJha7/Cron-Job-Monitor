import dotenv from "dotenv";
import mongoose from "mongoose";
import { withSrvDnsFallback } from "./mongo-dns.ts";

dotenv.config({
  path: new URL("../../.env", import.meta.url),
  quiet: true,
});

const DEFAULT_DB_NAME = "cron_job_monitor";

let connectPromise: Promise<typeof mongoose> | null = null;

/**
 * Connects Mongoose to MongoDB Atlas exclusively for application models.
 */
export async function connectMongoose(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    return mongoose;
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
    try {
      await withSrvDnsFallback(uri, async () => {
        try {
          await mongoose.connect(uri, {
            dbName,
            serverApi: {
              version: mongoose.mongo.ServerApiVersion.v1,
              strict: true,
              deprecationErrors: true,
            },
          });
          await mongoose.connection.getClient().db("admin").command({ ping: 1 });
        } catch (error) {
          await mongoose.disconnect().catch(() => {});
          throw error;
        }
      });

      console.log(`Connected Mongoose (database: ${dbName})`);
      return mongoose;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * Pings the MongoDB Atlas deployment using Mongoose's connection.
 */
export async function pingMongoose(): Promise<boolean> {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) {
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
 * Gracefully closes the Mongoose connection.
 */
export async function disconnectMongoose(): Promise<void> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.disconnected) {
    return;
  }

  try {
    await mongoose.disconnect();
    console.log("Disconnected Mongoose");
  } finally {
    connectPromise = null;
  }
}
