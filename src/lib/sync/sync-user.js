// Contribution sync orchestration.
//
// syncUser()      fetch from GitHub → store snapshots → recompute pet state
// recomputeUser() recompute pet state from stored snapshots only (no network)
//
// Dependencies (db, fetch, token decryption, clock) are injected so the whole
// flow can be tested without GitHub or a real server.

import { fetchContributionYears, fetchViewerProfile } from "../github/contributions.js";
import { GitHubAuthError, GitHubRateLimitError, describeSyncError } from "../github/errors.js";
import { SYNC_RULES } from "../progression/config.js";
import { buildPetState, diffPetState, isMilestoneEvent } from "../progression/engine.js";
import {
  getAchievementRecords,
  getOAuthAccount,
  getPet,
  getPreferences,
  getSnapshots,
  getSyncState,
  insertEvents,
  markTokenInvalid,
  recordAchievements,
  recordEvolutions,
  snapshotsToDays,
  updatePetForUser,
  updateSyncState,
  updateUserProfile,
  upsertSnapshot,
} from "../database/repositories.js";

const MINUTE = 60_000;

/**
 * Decides which contribution years need fetching. A year's snapshot is final
 * once it was fetched a few days after the year ended (late-arriving
 * contributions are rare after that); all other years are (re)fetched.
 */
export function yearsToFetch({ contributionYears = [], snapshots = [], now = new Date(), maxYears = SYNC_RULES.maxHistoryYears }) {
  const currentYear = now.getUTCFullYear();
  const years = [...new Set([currentYear, ...contributionYears])]
    .filter((y) => Number.isInteger(y) && y <= currentYear)
    .sort((a, b) => b - a)
    .slice(0, maxYears);
  const byYear = new Map(snapshots.map((s) => [s.year, s]));
  return years.filter((year) => {
    const snapshot = byYear.get(year);
    if (!snapshot) return true;
    const finalAfter = Date.UTC(year + 1, 0, 3);
    return new Date(snapshot.fetchedAt).getTime() < finalAfter;
  });
}

export function backoffDelayMs(failures, error) {
  const minutes = Math.min(SYNC_RULES.backoffMaxMinutes, SYNC_RULES.backoffBaseMinutes * 2 ** Math.max(0, failures - 1));
  let delay = minutes * MINUTE;
  if (error instanceof GitHubRateLimitError && error.resetAt) {
    const untilReset = new Date(error.resetAt).getTime() - Date.now();
    if (untilReset > delay) delay = untilReset;
  }
  return delay;
}

function compactDays(days) {
  const out = {};
  for (const { date, count } of days) if (count > 0) out[date] = count;
  return out;
}

/**
 * Recomputes and persists pet progression from stored snapshots.
 * @returns {Promise<{ state: object, events: object[] }>}
 */
export async function recomputeUser({ db, userId, now = new Date(), recordEvents = true }) {
  const [pet, prefs, snapshots, syncState, achievementRows] = await Promise.all([
    getPet(db, userId),
    getPreferences(db, userId),
    getSnapshots(db, userId),
    getSyncState(db, userId),
    getAchievementRecords(db, userId),
  ]);
  if (!pet) throw new Error("Pet record missing for user.");

  const achievementUnlocks = Object.fromEntries(achievementRows.map((a) => [a.achievementId, a.unlockedOn ?? "unknown"]));
  const hasSyncedBefore = Boolean(syncState?.lastSyncedAt);
  const days = snapshotsToDays(snapshots);
  const timeZone = prefs?.timeZone ?? "UTC";

  let state = buildPetState({
    days,
    timeZone,
    now,
    petName: pet.name,
    persisted: { stageId: pet.stage, lastMilestoneAt: pet.lastMilestoneAt, achievementUnlocks },
  });

  const previous = hasSyncedBefore
    ? {
        totalContributions: syncState.totalContributions,
        currentStreak: syncState.currentStreak,
        stageId: pet.stage,
        moodId: pet.mood,
        achievementIds: Object.keys(achievementUnlocks),
      }
    : null;
  const events = recordEvents ? diffPetState(previous, state) : [];

  const hadMilestone = events.some(isMilestoneEvent);
  if (hadMilestone) {
    // Re-derive the mood now that a milestone just happened.
    state = buildPetState({
      days,
      timeZone,
      now,
      petName: pet.name,
      persisted: { stageId: pet.stage, lastMilestoneAt: now, achievementUnlocks },
    });
  }

  await updatePetForUser(db, userId, {
    stage: state.stage.id,
    xp: state.level.xp,
    mood: state.mood.id,
    ...(hadMilestone ? { lastMilestoneAt: now } : {}),
  });
  await recordEvolutions(
    db,
    pet.id,
    state.evolutionHistory.map((e) => ({ stageId: e.stageId, reachedOn: e.reachedOn })),
  );
  await recordAchievements(db, userId, state.achievements.filter((a) => a.unlocked));
  await insertEvents(db, userId, events, now);
  await updateSyncState(db, userId, {
    currentStreak: state.stats.currentStreak,
    longestStreak: state.stats.longestStreak,
    totalContributions: state.stats.totalContributions,
  });

  return { state, events };
}

/**
 * Full refresh from GitHub for one user.
 *
 * @param {object} args
 * @param {object} args.db
 * @param {string} args.userId
 * @param {(encrypted: string) => string} args.decryptToken
 * @param {typeof fetch} [args.fetchImpl]
 * @param {Date} [args.now]
 * @param {number} [args.minIntervalMs] skip if the last attempt was more recent
 * @returns {Promise<{ status: "ok"|"partial"|"throttled"|"reauth"|"no_account"|"error", error?: string, events?: object[] }>}
 */
export async function syncUser({ db, userId, decryptToken, fetchImpl, now = new Date(), minIntervalMs = 0 }) {
  const account = await getOAuthAccount(db, userId);
  if (!account) return { status: "no_account" };
  if (account.tokenStatus !== "valid") return { status: "reauth" };

  const syncState = await getSyncState(db, userId);
  if (minIntervalMs > 0 && syncState?.lastAttemptAt && now - new Date(syncState.lastAttemptAt) < minIntervalMs) {
    return { status: "throttled" };
  }
  await updateSyncState(db, userId, { lastAttemptAt: now });

  try {
    const token = decryptToken(account.accessTokenEncrypted);
    const { profile } = await fetchViewerProfile(token, { fetchImpl });
    if (String(profile.githubId) !== String(account.providerAccountId)) {
      // The token belongs to a different GitHub account than the one linked.
      throw new GitHubAuthError("The stored GitHub token does not match this account.");
    }
    await updateUserProfile(db, userId, profile);

    const snapshots = await getSnapshots(db, userId);
    const years = yearsToFetch({ contributionYears: profile.contributionYears, snapshots, now });
    const { results, complete } = await fetchContributionYears(token, years, {
      fetchImpl,
      now,
      minRemaining: SYNC_RULES.minRateLimitRemaining,
    });
    for (const { year, calendar } of results) {
      await upsertSnapshot(db, userId, {
        year,
        totalContributions: calendar.totalContributions,
        restrictedCount: calendar.restrictedContributionsCount,
        days: compactDays(calendar.days),
        fetchedAt: now,
      });
    }

    const { events } = await recomputeUser({ db, userId, now });
    await updateSyncState(db, userId, {
      lastSyncedAt: now,
      lastError: complete ? null : "partial",
      consecutiveFailures: 0,
      hasRestrictedContributions: results.some((r) => r.calendar.hasRestrictedContributions),
      nextSyncAfter: new Date(
        now.getTime() + (complete ? SYNC_RULES.backgroundIntervalMinutes : SYNC_RULES.backoffBaseMinutes) * MINUTE,
      ),
    });
    return { status: complete ? "ok" : "partial", events };
  } catch (error) {
    if (error instanceof GitHubAuthError) await markTokenInvalid(db, userId);
    const failures = (syncState?.consecutiveFailures ?? 0) + 1;
    await updateSyncState(db, userId, {
      lastError: describeSyncError(error),
      consecutiveFailures: failures,
      nextSyncAfter: new Date(now.getTime() + backoffDelayMs(failures, error)),
    });
    return { status: error instanceof GitHubAuthError ? "reauth" : "error", error: describeSyncError(error) };
  }
}
