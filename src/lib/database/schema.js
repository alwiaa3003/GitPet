// Drizzle ORM schema for PostgreSQL.
//
// Only what GitPet needs is stored: public GitHub profile fields, an
// encrypted OAuth token, hashed session ids, per-year contribution
// snapshots, and pet / achievement / event records.

import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    githubId: bigint("github_id", { mode: "number" }).notNull(),
    login: text("login").notNull(),
    name: text("name"),
    avatarUrl: text("avatar_url"),
    profileUrl: text("profile_url"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("users_github_id_key").on(t.githubId),
    // Logins are case-insensitive on GitHub; the widget looks users up by login.
    uniqueIndex("users_login_lower_key").on(sql`lower(${t.login})`),
  ],
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("github"),
    providerAccountId: text("provider_account_id").notNull(),
    // AES-256-GCM ciphertext (see lib/security/crypto.js). Never plaintext.
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    scope: text("scope").notNull().default(""),
    tokenStatus: text("token_status").notNull().default("valid"), // valid | invalid
    ...timestamps,
  },
  (t) => [uniqueIndex("oauth_accounts_provider_account_key").on(t.provider, t.providerAccountId)],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the random session token held in the cookie.
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const userPreferences = pgTable("user_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  timeZone: text("time_zone").notNull().default("UTC"),
  // README widget: private until the user opts in.
  widgetPublic: boolean("widget_public").notNull().default(false),
  widgetShowStreak: boolean("widget_show_streak").notNull().default(true),
  widgetShowTotal: boolean("widget_show_total").notNull().default(false),
  ...timestamps,
});

export const pets = pgTable("pets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull().default("Mochi"),
  accessory: text("accessory").notNull().default("none"),
  // Highest stage reached — never lowered.
  stage: text("stage").notNull().default("egg"),
  xp: integer("xp").notNull().default(0),
  mood: text("mood").notNull().default("resting"),
  affection: integer("affection").notNull().default(0),
  lastInteractionAt: timestamp("last_interaction_at", { withTimezone: true }),
  lastMilestoneAt: timestamp("last_milestone_at", { withTimezone: true }),
  ...timestamps,
});

export const petEvolutions = pgTable(
  "pet_evolutions",
  {
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(),
    // Calendar date the streak first reached the stage threshold (if known).
    reachedOn: text("reached_on"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.petId, t.stage] })],
);

export const contributionSnapshots = pgTable(
  "contribution_snapshots",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    totalContributions: integer("total_contributions").notNull().default(0),
    restrictedCount: integer("restricted_count").notNull().default(0),
    // Compact map of active days: { "2024-03-01": 4, ... } (zero days omitted).
    days: jsonb("days").notNull().default({}),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.year] })],
);

// Cached statistics + sync bookkeeping (one row per user).
export const syncStates = pgTable("sync_states", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  totalContributions: integer("total_contributions").notNull().default(0),
  hasRestrictedContributions: boolean("has_restricted_contributions").notNull().default(false),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  lastError: text("last_error"),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  nextSyncAfter: timestamp("next_sync_after", { withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
});

export const achievements = pgTable(
  "achievements",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    unlockedOn: text("unlocked_on"),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    data: jsonb("data").notNull().default({}),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("activity_events_user_time_idx").on(t.userId, t.occurredAt)],
);
