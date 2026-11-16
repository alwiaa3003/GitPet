// Deterministic sample data for the public demo and the landing page.
//
// Demo mode exists so the full experience can be explored before GitHub
// OAuth and a database are configured. It is clearly labelled in the UI and
// never mixed with real accounts. Data is generated relative to "today" so
// the demo always has a living streak.

import { addDays, todayInTimeZone } from "../utils/dates.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_PROFILE = {
  login: "mochi-demo",
  name: "Demo Developer",
  avatarUrl: null,
  profileUrl: "https://github.com",
};

/**
 * ~2 years of contribution days ending today. Shape:
 *  - a 41-day streak last spring (longest),
 *  - weekday-heavy activity with occasional quiet weeks,
 *  - a 12-day streak that is current (today has contributions).
 */
export function generateDemoContributions({ now = new Date(), timeZone = "UTC", currentStreak = 12, days = 730 } = {}) {
  const today = todayInTimeZone(timeZone, now);
  const random = mulberry32(20240229);
  const out = [];
  const longestStart = days - 330;
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const index = days - 1 - i;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    let count = 0;
    const r = random();
    if (i < currentStreak) {
      count = 1 + Math.floor(r * 7);
    } else if (i === currentStreak) {
      count = 0; // the day before the current streak began
    } else if (index >= longestStart && index < longestStart + 41) {
      count = 1 + Math.floor(r * 9);
    } else if (index === longestStart - 1 || index === longestStart + 41) {
      count = 0;
    } else {
      const weekend = weekday === 0 || weekday === 6;
      const chance = weekend ? 0.25 : 0.68;
      if (r < chance) count = 1 + Math.floor(random() * (weekend ? 3 : 8));
      if (r > 0.985) count += 8; // the occasional big day
    }
    out.push({ date, count });
  }
  return out;
}
