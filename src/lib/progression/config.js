// Centralised, configurable game rules. Change values here — nothing else in
// the codebase hardcodes thresholds.

export const STAGES = [
  {
    id: "egg",
    name: "Egg",
    minStreak: 0,
    description: "A warm, speckled egg. Something inside is listening for keystrokes.",
  },
  {
    id: "baby",
    name: "Baby",
    minStreak: 1,
    description: "A tiny kitten with oversized ears and boundless curiosity.",
  },
  {
    id: "teen",
    name: "Teen",
    minStreak: 7,
    description: "Lanky, playful and always chasing the cursor.",
  },
  {
    id: "adult",
    name: "Adult",
    minStreak: 30,
    description: "A fluffy, confident companion with a proud striped tail.",
  },
  {
    id: "legendary",
    name: "Legendary",
    minStreak: 60,
    description: "Wears a tiny golden crown earned through two months of focus.",
  },
  {
    id: "mythical",
    name: "Mythical",
    minStreak: 100,
    description: "Celestial wings and a halo — a once-in-a-career companion.",
  },
];

export const STAGE_IDS = STAGES.map((stage) => stage.id);

/** Experience points. XP is derived from contribution history, so re-syncing never double-counts. */
export const XP_RULES = {
  perActiveDay: 10,
  perContribution: 2,
  maxContributionsPerDay: 10,
  // Level n starts at xpPerLevelCurve * (n - 1)^2 XP.
  xpPerLevelCurve: 25,
};

/** Energy decays gently while you are away, but never reaches zero. */
export const ENERGY_RULES = {
  activeToday: 100,
  activeYesterday: 85,
  decayPerDay: 12,
  minimum: 30,
};

export const MOOD_RULES = {
  celebrationWindowHours: 24,
  excitedDailyContributions: 5,
  excitedStreak: 7,
  sleepStartHour: 23,
  sleepEndHour: 6,
};

export const MOODS = {
  celebrating: { id: "celebrating", label: "Celebrating", expression: "joy" },
  excited: { id: "excited", label: "Excited", expression: "sparkle" },
  happy: { id: "happy", label: "Happy", expression: "happy" },
  sleepy: { id: "sleepy", label: "Sleepy", expression: "sleepy" },
  resting: { id: "resting", label: "Resting", expression: "calm" },
};

/**
 * Achievements. `metric` is one of: longestStreak, totalContributions,
 * activeDays. `threshold` is the value required. Unlock dates come from the
 * contribution history (the first day the milestone was reached).
 */
export const ACHIEVEMENTS = [
  {
    id: "first-contribution",
    name: "First Contribution",
    description: "Every great journey starts with a single green square.",
    condition: "Make your first contribution on GitHub.",
    metric: "totalContributions",
    threshold: 1,
    icon: "sprout",
  },
  {
    id: "streak-3",
    name: "Three-Day Streak",
    description: "Mochi noticed a pattern — and likes it.",
    condition: "Contribute on 3 consecutive days.",
    metric: "longestStreak",
    threshold: 3,
    icon: "paw",
  },
  {
    id: "streak-7",
    name: "Week Warrior",
    description: "A full week of showing up. Mochi grew into a teen!",
    condition: "Contribute on 7 consecutive days.",
    metric: "longestStreak",
    threshold: 7,
    icon: "flame",
  },
  {
    id: "streak-30",
    name: "30-Day Legend",
    description: "A month of momentum. Mochi is all grown up.",
    condition: "Contribute on 30 consecutive days.",
    metric: "longestStreak",
    threshold: 30,
    icon: "star",
  },
  {
    id: "streak-60",
    name: "Crowned Coder",
    description: "Sixty days without a break earns a tiny golden crown.",
    condition: "Contribute on 60 consecutive days.",
    metric: "longestStreak",
    threshold: 60,
    icon: "crown",
  },
  {
    id: "streak-100",
    name: "100-Day Champion",
    description: "A hundred days in a row. Truly mythical.",
    condition: "Contribute on 100 consecutive days.",
    metric: "longestStreak",
    threshold: 100,
    icon: "trophy",
  },
  {
    id: "contributions-100",
    name: "Century Club",
    description: "One hundred contributions: commits, PRs, reviews and issues all count.",
    condition: "Reach 100 total contributions.",
    metric: "totalContributions",
    threshold: 100,
    icon: "heart",
  },
  {
    id: "contributions-500",
    name: "Treat Jar",
    description: "Five hundred contributions — Mochi's treat jar is overflowing.",
    condition: "Reach 500 total contributions.",
    metric: "totalContributions",
    threshold: 500,
    icon: "fish",
  },
  {
    id: "contributions-1000",
    name: "Thousand Paws",
    description: "A thousand contributions. That's a lot of tiny paw prints.",
    condition: "Reach 1,000 total contributions.",
    metric: "totalContributions",
    threshold: 1000,
    icon: "gem",
  },
  {
    id: "active-days-100",
    name: "Familiar Face",
    description: "You've visited the keyboard on 100 different days.",
    condition: "Be active on 100 different days.",
    metric: "activeDays",
    threshold: 100,
    icon: "calendar",
  },
];

/** How often the background job refreshes a user, and how failures back off. */
export const SYNC_RULES = {
  backgroundIntervalMinutes: 60 * 3,
  staleAfterMinutes: 30,
  manualCooldownSeconds: 60,
  backoffBaseMinutes: 15,
  backoffMaxMinutes: 60 * 24,
  maxHistoryYears: 20,
  minRateLimitRemaining: 50,
};
