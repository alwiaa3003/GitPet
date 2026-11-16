import { defineConfig } from "drizzle-kit";

// Used by `npm run db:generate` to create SQL migrations in ./drizzle from
// the schema. Generating migrations does not need a database connection.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/database/schema.js",
  out: "./drizzle",
});
