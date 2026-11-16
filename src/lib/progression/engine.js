// Pet progression engine.
//
// Turns contribution statistics into pet state: evolution stage, progress,
// experience, energy, mood and achievements. Pure functions — persistence
// and presentation live elsewhere.
//
// Key rules
// - Evolution is earned by streaks: a stage unlocks once a streak reaches its
//   threshold. Because the longest streak is historical, and the persisted
//   stage is kept as a floor, Mochi never de-evolves after a missed day.
// - Progress to the next stage is measured with the *current* streak, so
//   consistency is what moves Mochi forward.
// - Experience (XP) is derived from the whole history, so it is stable and
//   cannot be double-counted by repeated syncs.
// - Missing days lower energy gently (never below a floor) and put Mochi in a
//   "resting" mood. Nothing is ever lost permanently.

import { calculateStreakStats, findMilestoneDates, normalizeContributionDays } from "../streaks/engine.js";
import { zonedDateParts } from "../utils/dates.js";
import {
  ACHIEVEMENTS,
  ENERGY_RULES,
  MOOD_RULES,
  MOODS,
  STAGES,
  XP_RULES,
} from "./config.js";

export function getStage(stageId) {
  return STAGES.find((stage) => stage.id === stageId) ?? STAGES[0];
}

export function stageIndex(stageId) {
  const index = STAGES.findIndex((stage) => stage.id === stageId);
  return index === -1 ? 0 : index;
}

export function stageForStreak(streak) {
  let result = STAGES[0];
  for (const stage of STAGES) {
    if (streak >= stage.minStreak) result = stage;
  }
  return result;
}

/** The higher of the persisted stage and the stage earned by the longest streak. */
export function resolveStage({ longestStreak = 0, persistedStageId = null } = {}) {
  const earned = stageForStreak(longestStreak);
  if (!persistedStageId) return earned;
  return stageIndex(persistedStageId) > stageIndex(earned.id) ? getStage(persistedStageId) : earned;
}

export function evolutionProgress({ stageId, currentStreak = 0 }) {
  const index = stageIndex(stageId);
  const next = STAGES[index + 1] ?? null;
  if (!next) {
    return { nextStage: null, isMaxStage: true, required: 0, current: currentStreak, remaining: 0, ratio: 1 };
  }
  const ratio = Math.max(0, Math.min(1, currentStreak / next.minStreak));
  return {
    nextStage: next,
    isMaxStage: false,
    required: next.minStreak,
    current: Math.min(currentStreak, next.minStreak),
    remaining: Math.max(0, next.minStreak - currentStreak),
    ratio,
  };
}

export function calculateXp(days, { today } = {}) {
  let xp = 0;
  for (const [date, count] of normalizeContributionDays(days)) {
    if (today && date > today) continue;
    if (count <= 0) continue;
    xp += XP_RULES.perActiveDay + Math.min(count, XP_RULES.maxContributionsPerDay) * XP_RULES.perContribution;
  }
  return xp;
}

export function levelForXp(xp) {
  const curve = XP_RULES.xpPerLevelCurve;
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / curve)) + 1;
  const levelStart = curve * (level - 1) ** 2;
  const nextLevelAt = curve * level ** 2;
  return {
    level,
    xp,
    levelStart,
    nextLevelAt,
    ratio: (xp - levelStart) / (nextLevelAt - levelStart),
  };
}

export function calculateEnergy(stats) {
  if (!stats.lastActiveDate) return ENERGY_RULES.minimum;
  const away = stats.daysSinceLastActive ?? 0;
  if (away <= 0) return ENERGY_RULES.activeToday;
  if (away === 1) return ENERGY_RULES.activeYesterday;
  return Math.max(
    ENERGY_RULES.minimum,
    ENERGY_RULES.activeYesterday - (away - 1) * ENERGY_RULES.decayPerDay,
  );
}

export function energyStatus(energy) {
  if (energy >= 90) return "Full of energy";
  if (energy >= 70) return "Cozy and content";
  if (energy >= 50) return "A little drowsy";
  return "Napping until your next contribution";
}

/**
 * Mood comes from real signals, in priority order:
 *   celebrating → a milestone (evolution / achievement) in the last 24h
 *   sleepy      → it's night in the user's time zone and they haven't coded today
 *   excited     → a big day, or an active day on a long streak
 *   happy       → the streak is alive (active today or yesterday)
 *   resting     → no recent activity (or still an egg)
 */
export function deriveMood({ stats, stageId, lastMilestoneAt = null, now = new Date(), timeZone = "UTC" }) {
  const hoursSinceMilestone = lastMilestoneAt
    ? (now.getTime() - new Date(lastMilestoneAt).getTime()) / 3_600_000
    : Infinity;
  if (stageId !== "egg" && hoursSinceMilestone >= 0 && hoursSinceMilestone <= MOOD_RULES.celebrationWindowHours) {
    return MOODS.celebrating;
  }

  const { hour } = zonedDateParts(now, timeZone);
  const isNight = hour >= MOOD_RULES.sleepStartHour || hour < MOOD_RULES.sleepEndHour;
  if (stageId !== "egg" && isNight && !stats.activeToday) return MOODS.sleepy;

  if (
    stats.todayCount >= MOOD_RULES.excitedDailyContributions ||
    (stats.activeToday && stats.currentStreak >= MOOD_RULES.excitedStreak)
  ) {
    return MOODS.excited;
  }
  if (stats.currentStreak > 0) return MOODS.happy;
  return MOODS.resting;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function moodMessage({ moodId, petName = "Mochi", stats, stageId }) {
  if (stageId === "egg") {
    return `${petName}'s egg is warm and waiting. Your first contribution will hatch it.`;
  }
  switch (moodId) {
    case "celebrating":
      return `${petName} is throwing a tiny party for your latest milestone!`;
    case "excited":
      return stats.todayCount >= MOOD_RULES.excitedDailyContributions
        ? `${plural(stats.todayCount, "contribution")} today! ${petName} can't sit still.`
        : `Day ${stats.currentStreak} of your streak — ${petName} is bouncing off the walls.`;
    case "happy":
      return stats.streakAtRisk
        ? `${petName} saved you a spot. One contribution today keeps your ${plural(stats.currentStreak, "day")} streak going.`
        : `${petName} is purring. You've already shown up today.`;
    case "sleepy":
      return stats.streakAtRisk
        ? `${petName} is drifting off. There's still time today to keep the streak cozy.`
        : `${petName} is curled up for the night. See you tomorrow.`;
    default:
      return `${petName} is napping in a sunbeam. Your next contribution will wake them up.`;
  }
}

/** Achievement status with accurate unlock dates from history. */
export function evaluateAchievements(stats, milestoneDates, persistedUnlocks = {}) {
  return ACHIEVEMENTS.map((achievement) => {
    const value = stats[achievement.metric] ?? 0;
    const metricKey =
      achievement.metric === "longestStreak" ? "streak" : achievement.metric === "totalContributions" ? "total" : "activeDays";
    const persisted = persistedUnlocks[achievement.id] ?? null;
    const unlocked = value >= achievement.threshold || Boolean(persisted);
    return {
      ...achievement,
      unlocked,
      unlockedOn: unlocked ? (milestoneDates[metricKey]?.[achievement.threshold] ?? persisted) : null,
      progress: Math.min(1, value / achievement.threshold),
      currentValue: value,
    };
  });
}

function milestoneThresholds() {
  const thresholds = { streak: new Set(), total: new Set(), activeDays: new Set() };
  for (const stage of STAGES) if (stage.minStreak > 0) thresholds.streak.add(stage.minStreak);
  for (const a of ACHIEVEMENTS) {
    if (a.metric === "longestStreak") thresholds.streak.add(a.threshold);
    if (a.metric === "totalContributions") thresholds.total.add(a.threshold);
    if (a.metric === "activeDays") thresholds.activeDays.add(a.threshold);
  }
  return {
    streak: [...thresholds.streak],
    total: [...thresholds.total],
    activeDays: [...thresholds.activeDays],
  };
}

/**
 * Builds the full pet state from contribution days.
 *
 * @param {object} input
 * @param {Array<{date:string,count:number}>} input.days
 * @param {string} [input.timeZone]
 * @param {Date} [input.now]
 * @param {string} [input.petName]
 * @param {{ stageId?: string, lastMilestoneAt?: string|Date, achievementUnlocks?: Record<string,string> }} [input.persisted]
 */
export function buildPetState({ days, timeZone = "UTC", now = new Date(), petName = "Mochi", persisted = {} }) {
  const stats = calculateStreakStats(days, { timeZone, now });
  const milestones = findMilestoneDates(days, milestoneThresholds(), { timeZone, now });
  const stage = resolveStage({ longestStreak: stats.longestStreak, persistedStageId: persisted.stageId });
  const progress = evolutionProgress({ stageId: stage.id, currentStreak: stats.currentStreak });
  const xp = calculateXp(days, { today: stats.today });
  const level = levelForXp(xp);
  const energy = calculateEnergy(stats);
  const mood = deriveMood({ stats, stageId: stage.id, lastMilestoneAt: persisted.lastMilestoneAt, now, timeZone });
  const achievements = evaluateAchievements(stats, milestones, persisted.achievementUnlocks);

  const evolutionHistory = STAGES.slice(0, stageIndex(stage.id) + 1).map((s) => ({
    stageId: s.id,
    name: s.name,
    reachedOn: s.minStreak === 0 ? null : (milestones.streak[s.minStreak] ?? null),
  }));

  return {
    stats,
    stage,
    stageIndex: stageIndex(stage.id),
    progress,
    level,
    energy,
    status: energyStatus(energy),
    mood,
    message: moodMessage({ moodId: mood.id, petName, stats, stageId: stage.id }),
    achievements,
    evolutionHistory,
  };
}

/**
 * Compares the previously persisted snapshot with freshly computed state and
 * returns the activity events worth recording.
 *
 * @param {null | { totalContributions:number, currentStreak:number, stageId:string, moodId:string, achievementIds:string[] }} previous
 * @param {ReturnType<typeof buildPetState>} next
 */
export function diffPetState(previous, next) {
  const events = [];
  const unlockedNow = next.achievements.filter((a) => a.unlocked).map((a) => a.id);

  if (!previous) {
    events.push({ type: "joined", data: { stageId: next.stage.id } });
    for (const id of unlockedNow) events.push({ type: "achievement", data: { achievementId: id } });
    return events;
  }

  const added = next.stats.totalContributions - (previous.totalContributions ?? 0);
  if (added > 0) events.push({ type: "contribution", data: { added } });

  if (next.stats.currentStreak > (previous.currentStreak ?? 0)) {
    events.push({ type: "streak", data: { from: previous.currentStreak ?? 0, to: next.stats.currentStreak } });
  }

  if (stageIndex(next.stage.id) > stageIndex(previous.stageId)) {
    events.push({ type: "evolved", data: { from: previous.stageId, to: next.stage.id } });
  }

  const before = new Set(previous.achievementIds ?? []);
  for (const id of unlockedNow) {
    if (!before.has(id)) events.push({ type: "achievement", data: { achievementId: id } });
  }

  if (previous.moodId && previous.moodId !== next.mood.id) {
    events.push({ type: "mood", data: { from: previous.moodId, to: next.mood.id } });
  }
  return events;
}

export function isMilestoneEvent(event) {
  return event.type === "evolved" || event.type === "achievement";
}
