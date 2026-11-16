// Centralised data access. Every function takes the Drizzle `db` as its first
// argument (so tests can pass an in-memory PGlite database) and every
// user-owned query is scoped by `userId` — callers cannot reach another
// user's rows by passing a different record id.

import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import {
  achievements,
  activityEvents,
  contributionSnapshots,
  oauthAccounts,
  petEvolutions,
  pets,
  sessions,
  syncStates,
  userPreferences,
  users,
} from "./schema.js";

// ---------------------------------------------------------------- users ----

/**
 * Creates or updates the user for a GitHub identity and stores the
 * (already encrypted) access token. Also ensures pet / preferences / sync
 * rows exist. Returns the user row.
 */
export async function upsertGitHubUser(db, { profile, encryptedToken, scope = "" }) {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        githubId: profile.githubId,
        login: profile.login,
        name: profile.name,
        avatarUrl: profile.avatarUrl,
        profileUrl: profile.profileUrl,
      })
      .onConflictDoUpdate({
        target: users.githubId,
        set: {
          login: profile.login,
          name: profile.name,
          avatarUrl: profile.avatarUrl,
          profileUrl: profile.profileUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    await tx
      .insert(oauthAccounts)
      .values({
        userId: user.id,
        provider: "github",
        providerAccountId: String(profile.githubId),
        accessTokenEncrypted: encryptedToken,
        scope,
        tokenStatus: "valid",
      })
      .onConflictDoUpdate({
        target: oauthAccounts.userId,
        set: { accessTokenEncrypted: encryptedToken, scope, tokenStatus: "valid", updatedAt: new Date() },
      });

    await tx.insert(pets).values({ userId: user.id }).onConflictDoNothing();
    await tx.insert(userPreferences).values({ userId: user.id }).onConflictDoNothing();
    await tx.insert(syncStates).values({ userId: user.id }).onConflictDoNothing();
    return user;
  });
}

export async function getUserById(db, userId) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

export async function getUserByLogin(db, login) {
  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.login}) = lower(${login})`)
    .limit(1);
  return user ?? null;
}

export async function updateUserProfile(db, userId, profile) {
  await db
    .update(users)
    .set({
      login: profile.login,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
      profileUrl: profile.profileUrl,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}

/** Deletes the user and — via ON DELETE CASCADE — all of their data. */
export async function deleteUser(db, userId) {
  await db.delete(users).where(eq(users.id, userId));
}

// ------------------------------------------------------------- accounts ----

export async function getOAuthAccount(db, userId) {
  const [row] = await db.select().from(oauthAccounts).where(eq(oauthAccounts.userId, userId)).limit(1);
  return row ?? null;
}

export async function markTokenInvalid(db, userId) {
  await db
    .update(oauthAccounts)
    .set({ tokenStatus: "invalid", updatedAt: new Date() })
    .where(eq(oauthAccounts.userId, userId));
}

// ------------------------------------------------------------- sessions ----

export async function insertSession(db, { id, userId, expiresAt }) {
  await db.insert(sessions).values({ id, userId, expiresAt });
}

export async function getSessionWithUser(db, sessionId) {
  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId))
    .limit(1);
  return row ?? null;
}

export async function extendSession(db, sessionId, expiresAt) {
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, sessionId));
}

export async function deleteSession(db, sessionId) {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function deleteExpiredSessions(db, now = new Date()) {
  await db.delete(sessions).where(lte(sessions.expiresAt, now));
}

// ---------------------------------------------------------- preferences ----

export async function getPreferences(db, userId) {
  const [row] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  return row ?? null;
}

const PREFERENCE_FIELDS = ["timeZone", "widgetPublic", "widgetShowStreak", "widgetShowTotal"];

export async function updatePreferences(db, userId, changes) {
  const set = { updatedAt: new Date() };
  for (const key of PREFERENCE_FIELDS) if (key in changes) set[key] = changes[key];
  await db
    .insert(userPreferences)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: userPreferences.userId, set });
}

// ----------------------------------------------------------------- pets ----

export async function getPet(db, userId) {
  const [row] = await db.select().from(pets).where(eq(pets.userId, userId)).limit(1);
  return row ?? null;
}

export async function updatePetForUser(db, userId, changes) {
  const allowed = ["name", "accessory", "stage", "xp", "mood", "affection", "lastInteractionAt", "lastMilestoneAt"];
  const set = { updatedAt: new Date() };
  for (const key of allowed) if (key in changes) set[key] = changes[key];
  const [row] = await db.update(pets).set(set).where(eq(pets.userId, userId)).returning();
  return row ?? null;
}

export async function recordInteraction(db, userId, { affectionGain, now = new Date() }) {
  const [row] = await db
    .update(pets)
    .set({
      affection: sql`least(${pets.affection} + ${affectionGain}, 1000)`,
      lastInteractionAt: now,
      updatedAt: now,
    })
    .where(eq(pets.userId, userId))
    .returning();
  return row ?? null;
}

export async function getEvolutions(db, userId) {
  return db
    .select({ stage: petEvolutions.stage, reachedOn: petEvolutions.reachedOn, recordedAt: petEvolutions.recordedAt })
    .from(petEvolutions)
    .innerJoin(pets, eq(petEvolutions.petId, pets.id))
    .where(eq(pets.userId, userId))
    .orderBy(asc(petEvolutions.recordedAt));
}

export async function recordEvolutions(db, petId, evolutions) {
  if (evolutions.length === 0) return;
  await db
    .insert(petEvolutions)
    .values(evolutions.map((e) => ({ petId, stage: e.stageId, reachedOn: e.reachedOn ?? null })))
    .onConflictDoNothing();
}

// ------------------------------------------------------------ snapshots ----

export async function getSnapshots(db, userId) {
  return db
    .select()
    .from(contributionSnapshots)
    .where(eq(contributionSnapshots.userId, userId))
    .orderBy(asc(contributionSnapshots.year));
}

export async function upsertSnapshot(db, userId, { year, totalContributions, restrictedCount, days, fetchedAt = new Date() }) {
  await db
    .insert(contributionSnapshots)
    .values({ userId, year, totalContributions, restrictedCount, days, fetchedAt })
    .onConflictDoUpdate({
      target: [contributionSnapshots.userId, contributionSnapshots.year],
      set: { totalContributions, restrictedCount, days, fetchedAt },
    });
}

/** Expands stored snapshots into [{ date, count }] for the engines. */
export function snapshotsToDays(snapshots) {
  const days = [];
  for (const snapshot of snapshots) {
    for (const [date, count] of Object.entries(snapshot.days ?? {})) days.push({ date, count: Number(count) });
  }
  return days;
}

// ----------------------------------------------------------- sync state ----

export async function getSyncState(db, userId) {
  const [row] = await db.select().from(syncStates).where(eq(syncStates.userId, userId)).limit(1);
  return row ?? null;
}

export async function updateSyncState(db, userId, changes) {
  const set = { ...changes, updatedAt: new Date() };
  await db
    .insert(syncStates)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: syncStates.userId, set });
}

/** Users due for a background refresh (valid tokens only), oldest first. */
export async function getUsersDueForSync(db, { now = new Date(), limit = 25 } = {}) {
  return db
    .select({ userId: syncStates.userId })
    .from(syncStates)
    .innerJoin(oauthAccounts, eq(oauthAccounts.userId, syncStates.userId))
    .where(and(lte(syncStates.nextSyncAfter, now), eq(oauthAccounts.tokenStatus, "valid")))
    .orderBy(asc(syncStates.nextSyncAfter))
    .limit(limit);
}

// --------------------------------------------------------- achievements ----

export async function getAchievementRecords(db, userId) {
  return db.select().from(achievements).where(eq(achievements.userId, userId));
}

export async function recordAchievements(db, userId, unlocked) {
  if (unlocked.length === 0) return;
  await db
    .insert(achievements)
    .values(unlocked.map((a) => ({ userId, achievementId: a.id, unlockedOn: a.unlockedOn ?? null })))
    .onConflictDoNothing();
}

// --------------------------------------------------------------- events ----

export async function insertEvents(db, userId, events, occurredAt = new Date()) {
  if (events.length === 0) return;
  await db.insert(activityEvents).values(
    events.map((e, i) => ({
      userId,
      type: e.type,
      data: e.data ?? {},
      // Preserve ordering within one sync.
      occurredAt: new Date(occurredAt.getTime() + i),
    })),
  );
}

export async function getRecentEvents(db, userId, limit = 20) {
  return db
    .select()
    .from(activityEvents)
    .where(eq(activityEvents.userId, userId))
    .orderBy(desc(activityEvents.occurredAt))
    .limit(limit);
}
