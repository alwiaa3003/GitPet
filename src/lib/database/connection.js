// Creates a Drizzle database for a connection string.
//
//   postgres://…  / postgresql://…  → node-postgres connection pool (production)
//   pglite:./.pglite               → embedded PGlite (local development & tests)
//
// PGlite is a WASM build of real PostgreSQL. It is a devDependency, so it is
// only loaded when a pglite: URL is used. PGlite databases are migrated
// automatically on open because they only ever exist on a developer machine.

import path from "node:path";
import * as schema from "./schema.js";

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export function isPgliteUrl(url) {
  return typeof url === "string" && url.startsWith("pglite:");
}

export async function createDatabase(url, { migrate = isPgliteUrl(url) } = {}) {
  if (!url) throw new Error("DATABASE_URL is not set.");

  if (isPgliteUrl(url)) {
    const location = url.slice("pglite:".length) || undefined; // empty → in-memory
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const client = location ? new PGlite(location) : new PGlite();
    const db = drizzle(client, { schema });
    if (migrate) {
      const { migrate: run } = await import("drizzle-orm/pglite/migrator");
      await run(db, { migrationsFolder: MIGRATIONS_FOLDER });
    }
    return { db, driver: "pglite", close: () => client.close() };
  }

  const { default: pg } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 30_000,
    ssl: process.env.DATABASE_SSL === "require" ? { rejectUnauthorized: true } : undefined,
  });
  const db = drizzle(pool, { schema });
  if (migrate) {
    const { migrate: run } = await import("drizzle-orm/node-postgres/migrator");
    await run(db, { migrationsFolder: MIGRATIONS_FOLDER });
  }
  return { db, driver: "pg", close: () => pool.end() };
}
