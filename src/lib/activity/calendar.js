// Builds GitHub-style contribution heatmap data (pure, testable).
//
// - Columns are weeks starting on Sunday; rows are weekdays.
// - The window ends today (user's zone) and covers 53 weeks.
// - Intensity levels 1–4 use quartiles of the non-zero counts in the window,
//   like GitHub, so a heavy day doesn't wash out everything else.

import { normalizeContributionDays } from "../streaks/engine.js";
import { addDays, dateRange, monthShortName, startOfWeek, weekdayOf } from "../utils/dates.js";

export function intensityThresholds(counts) {
  const nonZero = counts.filter((c) => c > 0).sort((a, b) => a - b);
  if (nonZero.length === 0) return [1, 1, 1];
  const q = (p) => nonZero[Math.min(nonZero.length - 1, Math.floor(p * nonZero.length))];
  return [q(0.25), q(0.5), q(0.75)];
}

export function levelFor(count, [t1, t2, t3]) {
  if (count <= 0) return 0;
  if (count <= t1) return 1;
  if (count <= t2) return 2;
  if (count <= t3) return 3;
  return 4;
}

/**
 * @returns {{ startDate: string, endDate: string, counts: number[], levels: number[],
 *   months: Array<{ label: string, column: number }>, weeks: number, total: number }}
 */
export function buildHeatmap(days, today, { weeks = 53 } = {}) {
  const map = normalizeContributionDays(days);
  const startDate = startOfWeek(addDays(today, -(weeks - 1) * 7));
  const dates = dateRange(startDate, today);
  const counts = dates.map((d) => map.get(d) ?? 0);
  const thresholds = intensityThresholds(counts);
  const levels = counts.map((c) => levelFor(c, thresholds));

  const months = [];
  let lastMonth = null;
  dates.forEach((date, i) => {
    const month = Number(date.slice(5, 7)) - 1;
    if (weekdayOf(date) === 0 && month !== lastMonth) {
      const column = Math.floor(i / 7);
      // Skip a label that would collide with the previous one.
      if (!months.length || column - months.at(-1).column >= 3) months.push({ label: monthShortName(month), column });
      lastMonth = month;
    }
  });

  return {
    startDate,
    endDate: today,
    counts,
    levels,
    months,
    weeks: Math.ceil(dates.length / 7),
    total: counts.reduce((sum, c) => sum + c, 0),
  };
}
