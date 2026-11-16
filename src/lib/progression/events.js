// Human-readable descriptions for activity events.

import { ACHIEVEMENTS, MOODS, STAGES } from "./config.js";

const stageName = (id) => STAGES.find((s) => s.id === id)?.name ?? id;
const achievementName = (id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id;
const moodLabel = (id) => MOODS[id]?.label ?? id;

export const EVENT_ICONS = {
  joined: "sprout",
  contribution: "heart",
  streak: "flame",
  evolved: "star",
  achievement: "trophy",
  mood: "paw",
  interaction: "fish",
  renamed: "sparkle",
};

export function describeEvent(event, petName = "Mochi") {
  const data = event?.data ?? {};
  switch (event?.type) {
    case "joined":
      return `${petName} moved in! Starting stage: ${stageName(data.stageId)}.`;
    case "contribution":
      return `New contribution${data.added === 1 ? "" : "s"} detected: +${data.added}.`;
    case "streak":
      return `Streak increased to ${data.to} day${data.to === 1 ? "" : "s"}.`;
    case "evolved":
      return `${petName} evolved from ${stageName(data.from)} to ${stageName(data.to)}!`;
    case "achievement":
      return `Achievement unlocked: ${achievementName(data.achievementId)}.`;
    case "mood":
      return `${petName}'s mood changed from ${moodLabel(data.from)} to ${moodLabel(data.to)}.`;
    case "renamed":
      return `Your pet is now called ${data.to}.`;
    default:
      return "Something happened in GitPet.";
  }
}
