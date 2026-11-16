// Maps pet state to animation + expression. Kept separate from both the
// engine (no presentation there) and the components (no rules there).

const MOOD_ANIMATION = {
  celebrating: "celebrating",
  excited: "happy",
  happy: "idle",
  sleepy: "sleeping",
  resting: "sleeping",
};

const MOOD_EXPRESSION = {
  celebrating: "joy",
  excited: "sparkle",
  happy: "open",
  sleepy: "sleepy",
  resting: "sleepy",
};

export function animationForMood(moodId, stageId) {
  if (stageId === "egg") return "idle";
  return MOOD_ANIMATION[moodId] ?? "idle";
}

export function expressionForMood(moodId) {
  return MOOD_EXPRESSION[moodId] ?? "open";
}

/** Intro animation for a recent evolution (within 24h), if any. */
export function introAnimation(events, nowIso) {
  const now = new Date(nowIso).getTime();
  const recent = events.find((e) => e.type === "evolved" && now - new Date(e.occurredAt).getTime() < 86_400_000);
  if (!recent) return null;
  return recent.data?.from === "egg" ? "hatching" : "evolving";
}

export const PERSONALITY = {
  egg: ["Warm", "Mysterious", "Listening"],
  baby: ["Curious", "Clumsy", "Snack-motivated"],
  teen: ["Playful", "Restless", "Cursor-chaser"],
  adult: ["Loyal", "Confident", "Keyboard-warmer"],
  legendary: ["Regal", "Focused", "Generous with purrs"],
  mythical: ["Serene", "Wise", "Slightly magical"],
};
