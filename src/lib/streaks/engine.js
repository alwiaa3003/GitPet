// Contribution streak engine.
//
// Pure functions only: no React, no database, no network. Every consumer
// (dashboard, widget, sync job, tests) calls into this module so there is a
// single definition of "streak".
//
// Definitions
// - A contribution day is a calendar date with a contribution count, as
//   reported by GitHub's contribution calendar. Contributions include
//   commits, pull requests, issues, reviews and more — not only commits.
// - An active day is a date with at least one contribution.
// - "Today" is evaluated in the user's selected time zone.
// - Dates after today are ignored (GitHub's calendar can include them when
//   the user's zone is behind UTC).
// - If today has no contributions yet, a streak that ended yesterday is still
//   current: the user has until the end of today to keep it alive.

import {
  addDays,
  isValidDateString,
  startOfWeek,
  todayInTimeZone,
  toDayNumber,
} from "../utils/dates.js";

/**
 * Normalises raw contribution days into a Map<date, count>.
 * - Invalid dates and negative / non-numeric counts are dropped.
 * - If the same date appears more than once (e.g. overlapping fetch windows),
 *   it is counted once, keeping the highest reported count.
 */
export function normalizeContributionDays(days) {
  const map = new Map();
  if (!Array.isArray(days)) return map;
  for (const day of days) {
    if (!day || !isValidDateString(day.date)) continue;
    const count = Number(day.count ?? day.contributionCount);
    if (!Number.isFinite(count) || count < 0) continue;
    const safeCount = Math.floor(count);
    const existing = map.get(day.date);
    if (existing === undefined || safeCount > existing) {
      map.set(day.date, safeCount);
    }
  }
  return map;
}

function sortedEntriesUpTo(map, today) {
  return [...map.entries()]
    .filter(([date]) => date <= today)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function runLengthEndingAt(activeSet, endDate) {
  let length = 0;
  let cursor = endDate;
  while (activeSet.has(cursor)) {
    length += 1;
    cursor = addDays(cursor, -1);
  }
  return length;
}

/**
 * Calculates all contribution statistics used by GitPet.
 *
 * @param {Array<{date: string, count: number}>} days
 * @param {{ timeZone?: string, now?: Date }} options
 */
export function calculateStreakStats(days, { timeZone = "UTC", now = new Date() } = {}) {
  const today = todayInTimeZone(timeZone, now);
  const yesterday = addDays(today, -1);
  const entries = sortedEntriesUpTo(normalizeContributionDays(days), today);

  const activeDates = entries.filter(([, count]) => count > 0).map(([date]) => date);
  const activeSet = new Set(activeDates);

  // Longest streak: walk sorted active dates, extending a run while dates are
  // exactly one calendar day apart.
  let longestStreak = 0;
  let longestStreakEnd = null;
  let run = 0;
  let previousDay = null;
  for (const date of activeDates) {
    const dayNumber = toDayNumber(date);
    run = previousDay !== null && dayNumber - previousDay === 1 ? run + 1 : 1;
    previousDay = dayNumber;
    if (run > longestStreak) {
      longestStreak = run;
      longestStreakEnd = date;
    }
  }

  const todayCount = entries.find(([date]) => date === today)?.[1] ?? 0;
  const activeToday = todayCount > 0;
  const streakEnd = activeToday ? today : activeSet.has(yesterday) ? yesterday : null;
  const currentStreak = streakEnd ? runLengthEndingAt(activeSet, streakEnd) : 0;

  const weekStart = startOfWeek(today);
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  let totalContributions = 0;
  let thisWeek = 0;
  let thisMonth = 0;
  let thisYear = 0;
  for (const [date, count] of entries) {
    totalContributions += count;
    if (date >= weekStart) thisWeek += count;
    if (date.startsWith(monthPrefix)) thisMonth += count;
    if (date.startsWith(yearPrefix)) thisYear += count;
  }

  const lastActiveDate = activeDates.at(-1) ?? null;
  const firstActiveDate = activeDates[0] ?? null;

  return {
    today,
    todayCount,
    activeToday,
    currentStreak,
    currentStreakStart: streakEnd ? addDays(streakEnd, -(currentStreak - 1)) : null,
    // The streak is alive but today still needs a contribution to extend it.
    streakAtRisk: !activeToday && currentStreak > 0,
    longestStreak,
    longestStreakStart: longestStreakEnd ? addDays(longestStreakEnd, -(longestStreak - 1)) : null,
    longestStreakEnd,
    totalContributions,
    activeDays: activeDates.length,
    thisWeek,
    thisMonth,
    thisYear,
    firstActiveDate,
    lastActiveDate,
    daysSinceLastActive: lastActiveDate ? toDayNumber(today) - toDayNumber(lastActiveDate) : null,
  };
}

/**
 * Finds the first calendar date on which each milestone was reached.
 * Used to give achievements and evolutions accurate historical dates.
 *
 * @returns {{ streak: Record<number,string>, total: Record<number,string>, activeDays: Record<number,string> }}
 */
export function findMilestoneDates(
  days,
  { streak = [], total = [], activeDays = [] } = {},
  { timeZone = "UTC", now = new Date() } = {},
) {
  const today = todayInTimeZone(timeZone, now);
  const entries = sortedEntriesUpTo(normalizeContributionDays(days), today);
  const result = { streak: {}, total: {}, activeDays: {} };

  const pendingStreak = [...new Set(streak)].sort((a, b) => a - b);
  const pendingTotal = [...new Set(total)].sort((a, b) => a - b);
  const pendingActive = [...new Set(activeDays)].sort((a, b) => a - b);

  let run = 0;
  let previousDay = null;
  let cumulative = 0;
  let activeCount = 0;

  for (const [date, count] of entries) {
    if (count <= 0) continue;
    const dayNumber = toDayNumber(date);
    run = previousDay !== null && dayNumber - previousDay === 1 ? run + 1 : 1;
    previousDay = dayNumber;
    cumulative += count;
    activeCount += 1;

    while (pendingStreak.length && run >= pendingStreak[0]) {
      result.streak[pendingStreak.shift()] = date;
    }
    while (pendingTotal.length && cumulative >= pendingTotal[0]) {
      result.total[pendingTotal.shift()] = date;
    }
    while (pendingActive.length && activeCount >= pendingActive[0]) {
      result.activeDays[pendingActive.shift()] = date;
    }
  }
  return result;
}

/** Sums contributions per month: [{ month: "2024-03", total, activeDays }]. */
export function summarizeByMonth(days, { timeZone = "UTC", now = new Date() } = {}) {
  const today = todayInTimeZone(timeZone, now);
  const months = new Map();
  for (const [date, count] of sortedEntriesUpTo(normalizeContributionDays(days), today)) {
    const key = date.slice(0, 7);
    const bucket = months.get(key) ?? { month: key, total: 0, activeDays: 0, bestDay: null };
    bucket.total += count;
    if (count > 0) {
      bucket.activeDays += 1;
      if (!bucket.bestDay || count > bucket.bestDay.count) bucket.bestDay = { date, count };
    }
    months.set(key, bucket);
  }
  return [...months.values()];
}
