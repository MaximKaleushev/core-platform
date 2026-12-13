import { MongoMemoryServer } from "mongodb-memory-server-core";
import path from "node:path";
import { mkdir } from "node:fs/promises";

export async function localMongo(persistent = false) {
  const dbPath = path.resolve(".local/data");
  if (persistent) await mkdir(dbPath, { recursive: true });
  return MongoMemoryServer.create({
    binary: {
      version: process.env.MONGOMS_VERSION || "8.0.17",
      downloadDir: path.resolve(".local/bin"),
    },
    instance: persistent ? { dbPath, storageEngine: "wiredTiger" } : {},
  });
}
