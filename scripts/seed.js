// Development seed: creates (or refreshes) one sample user, "mochi-dev",
// with ~2 years of generated contribution history so every page has data
// before GitHub OAuth is configured.
//
// - Refuses to run when NODE_ENV=production.
// - Touches only the seed user (GitHub id -1, which no real account can have).
// - The seed user has no real GitHub token; "Refresh" will ask to reconnect.
//
// Usage: npm run db:seed   (then `npm run dev:session` to sign in as it)
import { createDatabase } from "../src/lib/database/connection.js";
import { updatePreferences, updateSyncState, upsertGitHubUser, upsertSnapshot } from "../src/lib/database/repositories.js";
import { generateDemoContributions } from "../src/lib/demo/demo-data.js";
import { encryptSecret, parseEncryptionKey } from "../src/lib/security/crypto.js";
import { recomputeUser } from "../src/lib/sync/sync-user.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed a production database.");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url || !process.env.TOKEN_ENCRYPTION_KEY) {
  console.error("DATABASE_URL and TOKEN_ENCRYPTION_KEY must be set (see .env.example).");
  process.exit(1);
}

const { db, close } = await createDatabase(url, { migrate: true });
const key = parseEncryptionKey(process.env.TOKEN_ENCRYPTION_KEY);

const user = await upsertGitHubUser(db, {
  profile: {
    githubId: -1,
    login: "mochi-dev",
    name: "Dev Tester",
    avatarUrl: null,
    profileUrl: "https://github.com",
  },
  encryptedToken: encryptSecret("development-placeholder-token", key),
});

const now = new Date();
const days = generateDemoContributions({ now, currentStreak: 34, days: 760 });
const byYear = new Map();
for (const { date, count } of days) {
  const year = Number(date.slice(0, 4));
  const bucket = byYear.get(year) ?? {};
  if (count > 0) bucket[date] = count;
  byYear.set(year, bucket);
}
for (const [year, map] of byYear) {
  await upsertSnapshot(db, user.id, {
    year,
    totalContributions: Object.values(map).reduce((a, b) => a + b, 0),
    restrictedCount: 0,
    days: map,
    fetchedAt: now,
  });
}

await updatePreferences(db, user.id, { widgetPublic: true, widgetShowStreak: true, widgetShowTotal: true });
const { state } = await recomputeUser({ db, userId: user.id, now });
await updateSyncState(db, user.id, {
  lastSyncedAt: now,
  lastError: null,
  consecutiveFailures: 0,
  // Keep background refresh away from the placeholder token for a day.
  nextSyncAfter: new Date(now.getTime() + 24 * 60 * 60 * 1000),
});

console.log(
  `Seeded @mochi-dev: ${days.filter((d) => d.count > 0).length} active days, ` +
    `stage ${state.stage.name}, current streak ${state.stats.currentStreak}, longest ${state.stats.longestStreak}.`,
);
await close();
