import "dotenv/config";
import { MongoClient } from "mongodb";

export function resolveMongoUri(): string {
  const raw = (process.env.MONGODB_URI || process.env.MONGO_URI || "").trim();
  if (!raw) {
    throw new Error("MONGO_URI or MONGODB_URI is not defined in environment variables");
  }
  // Managed MongoDB instances (e.g. AletCloud) create the admin user in the `admin` DB
  // while the URI path targets the application database, requiring `authSource=admin`.
  if (raw.startsWith("mongodb://") && !/[?&]authSource=/i.test(raw)) {
    const sep = raw.includes("?") ? "&" : "?";
    return `${raw}${sep}authSource=admin`;
  }
  return raw;
}

export const RESOLVED_MONGO_URI = resolveMongoUri();
export const mongoClient = new MongoClient(RESOLVED_MONGO_URI);
export const mongoDb = mongoClient.db();
