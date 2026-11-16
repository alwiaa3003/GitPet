import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateStreakStats,
  findMilestoneDates,
  normalizeContributionDays,
  summarizeByMonth,
} from "../src/lib/streaks/engine.js";
import { addDays, diffInDays, isValidDateString, todayInTimeZone, weekdayOf } from "../src/lib/utils/dates.js";

const at = (iso) => new Date(iso);
const days = (...pairs) => pairs.map(([date, count]) => ({ date, count }));
/** Consecutive active days ending at `end` (inclusive). */
const run = (end, length, count = 1) =>
  Array.from({ length }, (_, i) => ({ date: addDays(end, -i), count }));

describe("date utilities", () => {
  it("validates real calendar dates including leap days", () => {
    assert.equal(isValidDateString("2024-02-29"), true);
    assert.equal(isValidDateString("2023-02-29"), false);
    assert.equal(isValidDateString("2024-13-01"), false);
    assert.equal(isValidDateString("2024-1-01"), false);
  });

  it("does arithmetic across month, year and leap boundaries", () => {
    assert.equal(addDays("2024-02-28", 1), "2024-02-29");
    assert.equal(addDays("2024-02-29", 1), "2024-03-01");
    assert.equal(addDays("2023-02-28", 1), "2023-03-01");
    assert.equal(addDays("2023-12-31", 1), "2024-01-01");
    assert.equal(diffInDays("2024-03-01", "2024-02-28"), 2);
  });

  it("computes weekdays (0 = Sunday)", () => {
    assert.equal(weekdayOf("2024-03-03"), 0);
    assert.equal(weekdayOf("2024-02-29"), 4);
  });

  it("resolves today in the user's time zone", () => {
    const instant = at("2024-06-01T02:30:00Z");
    assert.equal(todayInTimeZone("UTC", instant), "2024-06-01");
    assert.equal(todayInTimeZone("America/Los_Angeles", instant), "2024-05-31");
    assert.equal(todayInTimeZone("Asia/Tokyo", at("2024-05-31T16:00:00Z")), "2024-06-01");
    assert.equal(todayInTimeZone("Not/AZone", instant), "2024-06-01", "invalid zones fall back to UTC");
  });
});

describe("normalizeContributionDays", () => {
  it("deduplicates repeated dates without double counting", () => {
    const map = normalizeContributionDays(days(["2024-01-01", 3], ["2024-01-01", 5], ["2024-01-01", 2]));
    assert.equal(map.get("2024-01-01"), 5);
    assert.equal(map.size, 1);
  });

  it("drops malformed dates and counts", () => {
    const map = normalizeContributionDays([
      { date: "2024-02-30", count: 1 },
      { date: "2024-01-02", count: -1 },
      { date: "2024-01-03", count: "x" },
      { date: "2024-01-04", contributionCount: 2 },
      null,
    ]);
    assert.deepEqual([...map.entries()], [["2024-01-04", 2]]);
  });
});

describe("calculateStreakStats", () => {
  const now = at("2024-06-15T12:00:00Z");

  it("handles an empty history", () => {
    const stats = calculateStreakStats([], { now });
    assert.equal(stats.currentStreak, 0);
    assert.equal(stats.longestStreak, 0);
    assert.equal(stats.totalContributions, 0);
    assert.equal(stats.lastActiveDate, null);
  });

  it("counts a first contribution today as a 1-day streak", () => {
    const stats = calculateStreakStats(days(["2024-06-15", 1]), { now });
    assert.equal(stats.currentStreak, 1);
    assert.equal(stats.longestStreak, 1);
    assert.equal(stats.activeToday, true);
  });

  it("counts consecutive days", () => {
    const stats = calculateStreakStats(run("2024-06-15", 5), { now });
    assert.equal(stats.currentStreak, 5);
    assert.equal(stats.currentStreakStart, "2024-06-11");
  });

  it("breaks the streak on a missing day", () => {
    const history = [...run("2024-06-15", 3), ...run("2024-06-11", 4)]; // gap on 06-12
    const stats = calculateStreakStats(history, { now });
    assert.equal(stats.currentStreak, 3);
    assert.equal(stats.longestStreak, 4);
  });

  it("treats zero-count days as gaps", () => {
    const history = [...run("2024-06-15", 2), { date: "2024-06-13", count: 0 }, ...run("2024-06-12", 2)];
    assert.equal(calculateStreakStats(history, { now }).currentStreak, 2);
  });

  it("keeps yesterday's streak current while today has no contributions yet", () => {
    const history = [...run("2024-06-14", 6), { date: "2024-06-15", count: 0 }];
    const stats = calculateStreakStats(history, { now });
    assert.equal(stats.currentStreak, 6);
    assert.equal(stats.streakAtRisk, true);
    assert.equal(stats.activeToday, false);
  });

  it("ends the current streak once a full day is missed", () => {
    const stats = calculateStreakStats(run("2024-06-13", 6), { now });
    assert.equal(stats.currentStreak, 0);
    assert.equal(stats.longestStreak, 6);
    assert.equal(stats.daysSinceLastActive, 2);
  });

  it("tracks the longest streak separately from the current one", () => {
    const history = [...run("2024-03-31", 20), ...run("2024-06-15", 2)];
    const stats = calculateStreakStats(history, { now });
    assert.equal(stats.longestStreak, 20);
    assert.equal(stats.longestStreakStart, "2024-03-12");
    assert.equal(stats.longestStreakEnd, "2024-03-31");
    assert.equal(stats.currentStreak, 2);
  });

  it("continues streaks across month boundaries", () => {
    const stats = calculateStreakStats(run("2024-05-02", 4), { now: at("2024-05-02T10:00:00Z") });
    assert.equal(stats.currentStreak, 4);
    assert.equal(stats.currentStreakStart, "2024-04-29");
  });

  it("continues streaks across year boundaries", () => {
    const stats = calculateStreakStats(run("2024-01-02", 5), { now: at("2024-01-02T10:00:00Z") });
    assert.equal(stats.currentStreak, 5);
    assert.equal(stats.currentStreakStart, "2023-12-29");
    assert.equal(stats.thisYear, 2);
  });

  it("handles leap days inside a streak", () => {
    const stats = calculateStreakStats(days(["2024-02-28", 1], ["2024-02-29", 1], ["2024-03-01", 1]), {
      now: at("2024-03-01T09:00:00Z"),
    });
    assert.equal(stats.currentStreak, 3);
  });

  it("does not bridge Feb 28 → Mar 1 in non-leap years incorrectly", () => {
    const leapGap = calculateStreakStats(days(["2024-02-28", 1], ["2024-03-01", 1]), { now: at("2024-03-01T09:00:00Z") });
    assert.equal(leapGap.currentStreak, 1, "2024 has Feb 29, so this is a gap");
    const noGap = calculateStreakStats(days(["2023-02-28", 1], ["2023-03-01", 1]), { now: at("2023-03-01T09:00:00Z") });
    assert.equal(noGap.currentStreak, 2, "2023 has no Feb 29, so these are consecutive");
  });

  it("ignores future dates", () => {
    const stats = calculateStreakStats([...run("2024-06-15", 2), { date: "2024-06-16", count: 9 }], { now });
    assert.equal(stats.totalContributions, 2);
    assert.equal(stats.currentStreak, 2);
  });

  it("respects time zone boundaries when deciding what today is", () => {
    // 03:00 UTC on June 16 is still June 15 in New York.
    const instant = at("2024-06-16T03:00:00Z");
    const history = run("2024-06-15", 3);
    const ny = calculateStreakStats(history, { now: instant, timeZone: "America/New_York" });
    assert.equal(ny.today, "2024-06-15");
    assert.equal(ny.activeToday, true);
    assert.equal(ny.currentStreak, 3);

    // …but in Tokyo it's already June 16, so the streak is at risk (still current).
    const tokyo = calculateStreakStats(history, { now: instant, timeZone: "Asia/Tokyo" });
    assert.equal(tokyo.today, "2024-06-16");
    assert.equal(tokyo.streakAtRisk, true);
    assert.equal(tokyo.currentStreak, 3);
  });

  it("excludes a calendar day that is still in the future for zones behind UTC", () => {
    const instant = at("2024-06-16T03:00:00Z"); // June 15 in Los Angeles
    const history = days(["2024-06-15", 1], ["2024-06-16", 4]);
    const stats = calculateStreakStats(history, { now: instant, timeZone: "America/Los_Angeles" });
    assert.equal(stats.totalContributions, 1);
  });

  it("sums week, month and year totals", () => {
    const history = days(
      ["2023-12-31", 50],
      ["2024-05-31", 7],
      ["2024-06-08", 2], // previous week (Sat)
      ["2024-06-09", 3], // Sunday — start of this week
      ["2024-06-15", 4],
    );
    const stats = calculateStreakStats(history, { now });
    assert.equal(stats.thisWeek, 7);
    assert.equal(stats.thisMonth, 9);
    assert.equal(stats.thisYear, 16);
    assert.equal(stats.totalContributions, 66);
    assert.equal(stats.activeDays, 5);
  });
});

describe("findMilestoneDates", () => {
  it("finds the first date each milestone was reached", () => {
    const history = [...run("2024-01-10", 10, 2), ...run("2024-03-05", 3, 10)];
    const result = findMilestoneDates(history, { streak: [3, 7, 30], total: [1, 20, 100], activeDays: [5] }, { now: at("2024-06-01T00:00:00Z") });
    assert.equal(result.streak[3], "2024-01-03");
    assert.equal(result.streak[7], "2024-01-07");
    assert.equal(result.streak[30], undefined);
    assert.equal(result.total[1], "2024-01-01");
    assert.equal(result.total[20], "2024-01-10");
    assert.equal(result.total[100], undefined);
    assert.equal(result.activeDays[5], "2024-01-05");
  });
});

describe("summarizeByMonth", () => {
  it("groups totals by month", () => {
    const summary = summarizeByMonth(days(["2024-01-01", 2], ["2024-01-20", 5], ["2024-02-01", 0]), { now: at("2024-03-01T00:00:00Z") });
    assert.deepEqual(summary.map((m) => [m.month, m.total, m.activeDays]), [
      ["2024-01", 7, 2],
      ["2024-02", 0, 0],
    ]);
    assert.deepEqual(summary[0].bestDay, { date: "2024-01-20", count: 5 });
  });
});
