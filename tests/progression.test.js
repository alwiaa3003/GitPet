import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STAGES } from "../src/lib/progression/config.js";
import {
  buildPetState,
  calculateEnergy,
  deriveMood,
  diffPetState,
  evolutionProgress,
  levelForXp,
  resolveStage,
  stageForStreak,
} from "../src/lib/progression/engine.js";
import { addDays } from "../src/lib/utils/dates.js";

const run = (end, length, count = 1) => Array.from({ length }, (_, i) => ({ date: addDays(end, -i), count }));
const noon = (date) => new Date(`${date}T12:00:00Z`);

describe("evolution thresholds", () => {
  const cases = [
    [0, "egg"],
    [1, "baby"],
    [6, "baby"],
    [7, "teen"],
    [29, "teen"],
    [30, "adult"],
    [59, "adult"],
    [60, "legendary"],
    [99, "legendary"],
    [100, "mythical"],
    [365, "mythical"],
  ];
  for (const [streak, stage] of cases) {
    it(`${streak}-day streak → ${stage}`, () => assert.equal(stageForStreak(streak).id, stage));
  }

  it("is configured from a single table", () => {
    assert.deepEqual(STAGES.map((s) => s.minStreak), [0, 1, 7, 30, 60, 100]);
  });
});

describe("persistence of evolution stage", () => {
  it("never lowers a persisted stage", () => {
    assert.equal(resolveStage({ longestStreak: 3, persistedStageId: "adult" }).id, "adult");
  });
  it("raises the stage when the streak earns it", () => {
    assert.equal(resolveStage({ longestStreak: 31, persistedStageId: "teen" }).id, "adult");
  });
});

describe("evolution progress", () => {
  it("measures the current streak against the next threshold", () => {
    const progress = evolutionProgress({ stageId: "teen", currentStreak: 15 });
    assert.equal(progress.nextStage.id, "adult");
    assert.equal(progress.remaining, 15);
    assert.equal(progress.ratio, 0.5);
  });
  it("caps at the final stage", () => {
    const progress = evolutionProgress({ stageId: "mythical", currentStreak: 5 });
    assert.equal(progress.isMaxStage, true);
    assert.equal(progress.ratio, 1);
  });
});

describe("missed-day behaviour", () => {
  it("keeps the stage, pauses the streak and lowers energy gently", () => {
    const history = run("2024-03-31", 35); // reached adult in March
    const state = buildPetState({ days: history, now: noon("2024-04-10") });
    assert.equal(state.stats.currentStreak, 0);
    assert.equal(state.stage.id, "adult", "stage is kept after a broken streak");
    assert.equal(state.mood.id, "resting");
    assert.ok(state.energy >= 30, "energy never drops below the floor");
    assert.match(state.message, /napping/i);
  });

  it("energy decays with time away but has a floor", () => {
    assert.equal(calculateEnergy({ lastActiveDate: "2024-01-01", daysSinceLastActive: 0 }), 100);
    assert.equal(calculateEnergy({ lastActiveDate: "2024-01-01", daysSinceLastActive: 1 }), 85);
    assert.equal(calculateEnergy({ lastActiveDate: "2024-01-01", daysSinceLastActive: 3 }), 61);
    assert.equal(calculateEnergy({ lastActiveDate: "2024-01-01", daysSinceLastActive: 90 }), 30);
    assert.equal(calculateEnergy({ lastActiveDate: null }), 30);
  });
});

describe("mood determination", () => {
  const base = { activeToday: false, todayCount: 0, currentStreak: 0, streakAtRisk: false };

  it("celebrates within 24h of a milestone", () => {
    const now = new Date("2024-06-15T12:00:00Z");
    const mood = deriveMood({ stats: base, stageId: "teen", lastMilestoneAt: new Date("2024-06-15T01:00:00Z"), now });
    assert.equal(mood.id, "celebrating");
    const later = deriveMood({ stats: base, stageId: "teen", lastMilestoneAt: new Date("2024-06-13T01:00:00Z"), now });
    assert.notEqual(later.id, "celebrating");
  });

  it("is excited on a big day", () => {
    const mood = deriveMood({ stats: { ...base, activeToday: true, todayCount: 6, currentStreak: 2 }, stageId: "baby", now: noon("2024-06-15") });
    assert.equal(mood.id, "excited");
  });

  it("is happy while the streak is alive", () => {
    const mood = deriveMood({ stats: { ...base, currentStreak: 3, streakAtRisk: true }, stageId: "baby", now: noon("2024-06-15") });
    assert.equal(mood.id, "happy");
  });

  it("is sleepy at night in the user's time zone when today is still empty", () => {
    const now = new Date("2024-06-15T15:00:00Z"); // midnight in Tokyo, mid-afternoon in UTC
    const mood = deriveMood({ stats: { ...base, currentStreak: 3 }, stageId: "baby", now, timeZone: "Asia/Tokyo" });
    assert.equal(mood.id, "sleepy");
    const utc = deriveMood({ stats: { ...base, currentStreak: 3 }, stageId: "baby", now, timeZone: "UTC" });
    assert.equal(utc.id, "happy");
  });

  it("rests when there is no recent activity", () => {
    assert.equal(deriveMood({ stats: base, stageId: "adult", now: noon("2024-06-15") }).id, "resting");
  });
});

describe("achievement unlocking", () => {
  it("unlocks from real data with historical dates", () => {
    const history = [...run("2024-02-07", 7, 2)];
    const state = buildPetState({ days: history, now: noon("2024-03-01") });
    const byId = Object.fromEntries(state.achievements.map((a) => [a.id, a]));
    assert.equal(byId["first-contribution"].unlocked, true);
    assert.equal(byId["first-contribution"].unlockedOn, "2024-02-01");
    assert.equal(byId["streak-3"].unlockedOn, "2024-02-03");
    assert.equal(byId["streak-7"].unlocked, true);
    assert.equal(byId["streak-30"].unlocked, false);
    assert.equal(byId["streak-30"].progress, 7 / 30);
  });

  it("keeps previously persisted unlocks even if history is no longer available", () => {
    const state = buildPetState({ days: [], now: noon("2024-03-01"), persisted: { achievementUnlocks: { "streak-30": "2022-05-01" } } });
    const a = state.achievements.find((x) => x.id === "streak-30");
    assert.equal(a.unlocked, true);
    assert.equal(a.unlockedOn, "2022-05-01");
  });
});

describe("experience and levels", () => {
  it("derives XP from history deterministically", () => {
    const state = buildPetState({ days: run("2024-01-05", 5, 3), now: noon("2024-01-05") });
    assert.equal(state.level.xp, 5 * (10 + 3 * 2));
  });
  it("maps XP to levels", () => {
    assert.equal(levelForXp(0).level, 1);
    assert.equal(levelForXp(24).level, 1);
    assert.equal(levelForXp(25).level, 2);
    assert.equal(levelForXp(100).level, 3);
  });
});

describe("milestone events", () => {
  it("emits joined + achievements on first sync", () => {
    const next = buildPetState({ days: run("2024-01-03", 3), now: noon("2024-01-03") });
    const events = diffPetState(null, next);
    assert.equal(events[0].type, "joined");
    assert.ok(events.some((e) => e.type === "achievement" && e.data.achievementId === "streak-3"));
  });

  it("emits contribution, streak, evolution, achievement and mood changes", () => {
    const next = buildPetState({ days: run("2024-01-07", 7), now: noon("2024-01-07"), persisted: { stageId: "baby" } });
    const events = diffPetState(
      { totalContributions: 6, currentStreak: 6, stageId: "baby", moodId: "resting", achievementIds: ["first-contribution", "streak-3"] },
      next,
    );
    const types = events.map((e) => e.type);
    assert.deepEqual(types, ["contribution", "streak", "evolved", "achievement", "mood"]);
    assert.deepEqual(events[2].data, { from: "baby", to: "teen" });
    assert.equal(events[3].data.achievementId, "streak-7");
  });

  it("emits nothing when nothing changed", () => {
    const next = buildPetState({ days: run("2024-01-02", 2), now: noon("2024-01-02") });
    const events = diffPetState(
      { totalContributions: 2, currentStreak: 2, stageId: "baby", moodId: next.mood.id, achievementIds: ["first-contribution"] },
      next,
    );
    assert.deepEqual(events, []);
  });
});
