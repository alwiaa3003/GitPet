import "server-only";
import { redirect } from "next/navigation";
import { after, connection } from "next/server";
import { cache } from "react";
import { getCurrentUser, isDemoSession } from "./auth/session.js";
import { decryptAccessToken } from "./auth/tokens.js";
import { getDb } from "./database/client.js";
import {
  getAchievementRecords,
  getEvolutions,
  getOAuthAccount,
  getPet,
  getPreferences,
  getRecentEvents,
  getSnapshots,
  getSyncState,
  snapshotsToDays,
} from "./database/repositories.js";
import { DEMO_PROFILE, generateDemoContributions } from "./demo/demo-data.js";
import { SYNC_RULES } from "./progression/config.js";
import { buildPetState } from "./progression/engine.js";
import { describeEvent } from "./progression/events.js";
import { syncUser } from "./sync/sync-user.js";

// The view model every app page renders from. It contains display data only:
// no tokens, no internal ids beyond what the UI needs.

function buildEvents(rows, petName) {
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    data: row.data ?? {},
    text: describeEvent(row, petName),
    occurredAt: new Date(row.occurredAt).toISOString(),
  }));
}

async function loadLiveViewer(user) {
  const db = await getDb();
  const [pet, prefs, snapshots, syncState, achievementRows, evolutions, eventRows, account] = await Promise.all([
    getPet(db, user.id),
    getPreferences(db, user.id),
    getSnapshots(db, user.id),
    getSyncState(db, user.id),
    getAchievementRecords(db, user.id),
    getEvolutions(db, user.id),
    getRecentEvents(db, user.id, 30),
    getOAuthAccount(db, user.id),
  ]);

  const now = new Date();
  const timeZone = prefs?.timeZone ?? "UTC";
  const days = snapshotsToDays(snapshots);
  const petName = pet?.name ?? "Mochi";
  const state = buildPetState({
    days,
    timeZone,
    now,
    petName,
    persisted: {
      stageId: pet?.stage,
      lastMilestoneAt: pet?.lastMilestoneAt,
      achievementUnlocks: Object.fromEntries(achievementRows.map((a) => [a.achievementId, a.unlockedOn ?? "unknown"])),
    },
  });

  // Stale-while-revalidate: if the data is old, refresh after the response
  // is sent. The background cron remains the primary refresh mechanism.
  const tokenStatus = account?.tokenStatus ?? "missing";
  const lastSyncedAt = syncState?.lastSyncedAt ? new Date(syncState.lastSyncedAt) : null;
  const isStale = !lastSyncedAt || now - lastSyncedAt > SYNC_RULES.staleAfterMinutes * 60_000;
  const due = !syncState?.nextSyncAfter || new Date(syncState.nextSyncAfter) <= now || !lastSyncedAt;
  if (tokenStatus === "valid" && isStale && due) {
    after(async () => {
      try {
        await syncUser({
          db,
          userId: user.id,
          decryptToken: decryptAccessToken,
          minIntervalMs: SYNC_RULES.manualCooldownSeconds * 1000,
        });
      } catch (error) {
        console.error("[sync] background refresh failed:", error?.name ?? "Error");
      }
    });
  }

  return {
    mode: "live",
    now: now.toISOString(),
    user,
    preferences: {
      timeZone,
      widgetPublic: prefs?.widgetPublic ?? false,
      widgetShowStreak: prefs?.widgetShowStreak ?? true,
      widgetShowTotal: prefs?.widgetShowTotal ?? false,
    },
    pet: {
      name: petName,
      accessory: pet?.accessory ?? "none",
      affection: pet?.affection ?? 0,
      lastInteractionAt: pet?.lastInteractionAt ? new Date(pet.lastInteractionAt).toISOString() : null,
    },
    state,
    days,
    events: buildEvents(eventRows, petName),
    evolutions: evolutions.map((e) => ({ stageId: e.stage, reachedOn: e.reachedOn })),
    sync: {
      lastSyncedAt: lastSyncedAt?.toISOString() ?? null,
      lastError: syncState?.lastError ?? null,
      tokenStatus,
      neverSynced: !lastSyncedAt,
      hasRestrictedContributions: syncState?.hasRestrictedContributions ?? false,
      years: snapshots.map((s) => s.year),
    },
  };
}

function demoEvents(state, petName, now) {
  const events = [];
  const push = (type, data, date) =>
    events.push({ id: `${type}-${events.length}`, type, data, occurredAt: date ? new Date(`${date}T18:00:00Z`) : now });
  push("contribution", { added: state.stats.todayCount }, null);
  push("streak", { to: state.stats.currentStreak }, null);
  for (const a of state.achievements) if (a.unlockedOn) push("achievement", { achievementId: a.id }, a.unlockedOn);
  const history = state.evolutionHistory.filter((e) => e.reachedOn);
  history.forEach((e, i) => {
    if (i > 0) push("evolved", { from: history[i - 1].stageId, to: e.stageId }, e.reachedOn);
  });
  return events
    .sort((a, b) => b.occurredAt - a.occurredAt)
    .slice(0, 30)
    .map((e) => ({ id: e.id, type: e.type, data: e.data, text: describeEvent(e, petName), occurredAt: e.occurredAt.toISOString() }));
}

function loadDemoViewer() {
  const now = new Date();
  const timeZone = "UTC";
  const days = generateDemoContributions({ now, timeZone });
  const petName = "Mochi";
  const state = buildPetState({ days, timeZone, now, petName });
  return {
    mode: "demo",
    now: now.toISOString(),
    user: { id: "demo", ...DEMO_PROFILE },
    preferences: { timeZone, widgetPublic: true, widgetShowStreak: true, widgetShowTotal: true },
    pet: { name: petName, accessory: "scarf", affection: 120, lastInteractionAt: null },
    state,
    days,
    events: demoEvents(state, petName, now),
    evolutions: state.evolutionHistory.map((e) => ({ stageId: e.stageId, reachedOn: e.reachedOn })),
    sync: {
      lastSyncedAt: now.toISOString(),
      lastError: null,
      tokenStatus: "demo",
      neverSynced: false,
      hasRestrictedContributions: false,
      years: [],
    },
  };
}

/** Resolves the current viewer (signed-in user or demo), or null. */
export const getViewer = cache(async () => {
  const user = await getCurrentUser();
  // Everything below depends on the current time (streaks, moods), so it
  // must render per request rather than in a prerender / prefetch pass.
  await connection();
  if (user) return loadLiveViewer(user);
  if (await isDemoSession()) return loadDemoViewer();
  return null;
});

export async function requireViewer(nextPath = "/dashboard") {
  const viewer = await getViewer();
  if (!viewer) redirect(`/signin?next=${encodeURIComponent(nextPath)}`);
  return viewer;
}
