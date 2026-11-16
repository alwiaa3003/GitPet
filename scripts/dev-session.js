// Development helper: creates a session for the seeded "mochi-dev" user and
// prints the cookie to paste into your browser (DevTools → Application →
// Cookies) so you can explore the signed-in app without GitHub OAuth.
// Refuses to run when NODE_ENV=production. There is deliberately no HTTP
// route for this.
import { createSession } from "../src/lib/auth/session-store.js";
import { createDatabase } from "../src/lib/database/connection.js";
import { getUserByLogin } from "../src/lib/database/repositories.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to create sessions in production.");
  process.exit(1);
}

const { db, close } = await createDatabase(process.env.DATABASE_URL, { migrate: true });
const user = await getUserByLogin(db, "mochi-dev");
if (!user) {
  console.error("Seed user not found. Run `npm run db:seed` first.");
  await close();
  process.exit(1);
}
const { token, expiresAt } = await createSession(db, user.id);
await close();

if (process.argv.includes("--raw")) {
  process.stdout.write(token);
} else {
  console.log("Set this cookie for http://localhost:3000 (Path=/, HttpOnly):");
  console.log(`  gitpet_session=${token}`);
  console.log(`Expires ${expiresAt.toISOString()}`);
}
