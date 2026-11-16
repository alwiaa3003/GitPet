// Applies SQL migrations from ./drizzle to DATABASE_URL.
// Usage: npm run db:migrate   (reads .env.local if present)
import { createDatabase } from "../src/lib/database/connection.js";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local first.");
  process.exit(1);
}

const { driver, close } = await createDatabase(url, { migrate: true });
await close();
console.log(`Migrations applied (${driver}).`);
