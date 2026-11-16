// Input validation helpers. Each returns { ok: true, value } or
// { ok: false, error } so callers can surface friendly messages without
// throwing on user input.

import { ACCESSORY_IDS } from "../pet/sprites.js";
import { isValidTimeZone } from "../utils/dates.js";

// GitHub usernames: 1–39 chars, alphanumeric or single hyphens, no leading or
// trailing hyphen.
const GITHUB_LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function validateGitHubLogin(input) {
  const value = typeof input === "string" ? input.trim() : "";
  if (!GITHUB_LOGIN_RE.test(value)) return { ok: false, error: "Invalid GitHub username." };
  return { ok: true, value };
}

export const PET_NAME_MAX = 24;

export function validatePetName(input) {
  if (typeof input !== "string") return { ok: false, error: "Please enter a name." };
  // Collapse whitespace, strip control characters.
  const value = input.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (value.length === 0) return { ok: false, error: "Please enter a name." };
  if ([...value].length > PET_NAME_MAX) {
    return { ok: false, error: `Names can be at most ${PET_NAME_MAX} characters.` };
  }
  // Letters (any script), numbers, spaces and a few friendly punctuation marks.
  if (!/^[\p{L}\p{N} '\-_.!]+$/u.test(value)) {
    return { ok: false, error: "Use letters, numbers, spaces and - _ . ' ! only." };
  }
  return { ok: true, value };
}

export function validateTimeZone(input) {
  const value = typeof input === "string" ? input.trim() : "";
  if (value.length > 64 || !isValidTimeZone(value)) return { ok: false, error: "Unknown time zone." };
  return { ok: true, value };
}

export function validateAccessory(input) {
  return ACCESSORY_IDS.includes(input)
    ? { ok: true, value: input }
    : { ok: false, error: "Unknown accessory." };
}

export const PET_INTERACTIONS = ["pet", "feed", "play"];

export function validateInteraction(input) {
  return PET_INTERACTIONS.includes(input)
    ? { ok: true, value: input }
    : { ok: false, error: "Unknown interaction." };
}

/** Checkbox values from FormData: "on" / "true" are truthy, missing is false. */
export function parseCheckbox(value) {
  return value === "on" || value === "true" || value === true;
}
