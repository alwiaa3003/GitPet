// Loads the public pet card for a GitHub login, applying privacy settings.
// Uses only cached data from the database — never calls GitHub — so viewers
// of a README never trigger API requests or need to authenticate.

import { getPet, getPreferences, getSnapshots, getUserByLogin, getAchievementRecords, snapshotsToDays } from "../database/repositories.js";
import { buildPetState } from "../progression/engine.js";
import { expressionForMood } from "../pet/presentation.js";
import { generateDemoContributions } from "../demo/demo-data.js";

function toCard({ login, petName, accessory, state, showStreak, showTotal }) {
  return {
    login,
    petName,
    accessory,
    stageId: state.stage.id,
    stageName: state.stage.name,
    expression: expressionForMood(state.mood.id),
    level: state.level.level,
    currentStreak: showStreak ? state.stats.currentStreak : null,
    totalContributions: showTotal ? state.stats.totalContributions : null,
    message: widgetMessage(petName, state, showStreak),
  };
}

function widgetMessage(petName, state, showStreak) {
  if (state.stage.id === "egg") return `${petName} is waiting to hatch.`;
  if (!showStreak) return `${petName} the ${state.stage.name.toLowerCase()} cat · ${state.mood.label.toLowerCase()}`;
  if (state.stats.activeToday) return `Coded today — ${petName} is ${state.mood.label.toLowerCase()}!`;
  if (state.stats.currentStreak > 0) return `${petName} is saving a spot for today's commit.`;
  return `${petName} is napping until the next contribution.`;
}

/**
 * @param {object} db
 * @param {string} login  already validated
 * @param {{ now?: Date, viewerUserId?: string|null, preview?: boolean }} options
 * @returns {Promise<{ status: "ok"|"private"|"missing", card?: object, isOwnerPreview?: boolean }>}
 */
export async function loadWidgetCard(db, login, { now = new Date(), viewerUserId = null, preview = false } = {}) {
  const user = await getUserByLogin(db, login);
  if (!user) return { status: "missing" };
  const prefs = await getPreferences(db, user.id);
  const isOwner = viewerUserId !== null && viewerUserId === user.id;
  const isPublic = prefs?.widgetPublic === true;
  if (!isPublic && !(preview && isOwner)) return { status: "private" };

  const [pet, snapshots, achievementRows] = await Promise.all([
    getPet(db, user.id),
    getSnapshots(db, user.id),
    getAchievementRecords(db, user.id),
  ]);
  const petName = pet?.name ?? "Mochi";
  const state = buildPetState({
    days: snapshotsToDays(snapshots),
    timeZone: prefs?.timeZone ?? "UTC",
    now,
    petName,
    persisted: {
      stageId: pet?.stage,
      lastMilestoneAt: pet?.lastMilestoneAt,
      achievementUnlocks: Object.fromEntries(achievementRows.map((a) => [a.achievementId, a.unlockedOn ?? "unknown"])),
    },
  });
  return {
    status: "ok",
    isOwnerPreview: !isPublic,
    card: toCard({
      login: user.login,
      petName,
      accessory: pet?.accessory ?? "none",
      state,
      showStreak: prefs?.widgetShowStreak ?? true,
      showTotal: prefs?.widgetShowTotal ?? false,
    }),
  };
}

export function demoWidgetCard(now = new Date()) {
  const state = buildPetState({ days: generateDemoContributions({ now }), now, petName: "Mochi" });
  return toCard({ login: "mochi-demo", petName: "Mochi", accessory: "scarf", state, showStreak: true, showTotal: true });
}
