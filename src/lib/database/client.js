import "server-only";
import { createDatabase } from "./connection.js";

// One database handle per server process. Cached on globalThis so Next.js
// hot reloads in development don't open a new pool on every edit.
const globalForDb = globalThis;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

export async function getDb() {
  if (!isDatabaseConfigured()) {
    throw new Error("Database is not configured. Set DATABASE_URL (see .env.example).");
  }
  if (!globalForDb.__gitpetDb) {
    globalForDb.__gitpetDb = createDatabase(process.env.DATABASE_URL).catch((error) => {
      globalForDb.__gitpetDb = undefined;
      throw error;
    });
  }
  const { db } = await globalForDb.__gitpetDb;
  return db;
}
