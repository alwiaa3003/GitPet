// High-level GitHub data functions built on the GraphQL client, with strict
// validation of every response before it reaches the rest of the app.

import { isValidDateString } from "../utils/dates.js";
import { githubGraphQL } from "./client.js";
import { GitHubRateLimitError, GitHubResponseError } from "./errors.js";
import { CONTRIBUTION_CALENDAR_QUERY, VIEWER_PROFILE_QUERY, calendarVariablesForYear } from "./queries.js";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Validates and narrows a ViewerProfile response. */
export function parseViewerProfile(data) {
  const viewer = data?.viewer;
  if (!isObject(viewer) || typeof viewer.login !== "string" || !Number.isInteger(viewer.databaseId)) {
    throw new GitHubResponseError("GitHub did not return a valid profile.");
  }
  const years = viewer.contributionsCollection?.contributionYears;
  return {
    githubId: viewer.databaseId,
    login: viewer.login,
    name: typeof viewer.name === "string" ? viewer.name : null,
    avatarUrl: typeof viewer.avatarUrl === "string" ? viewer.avatarUrl : null,
    profileUrl: typeof viewer.url === "string" ? viewer.url : `https://github.com/${viewer.login}`,
    bio: typeof viewer.bio === "string" ? viewer.bio.slice(0, 280) : null,
    createdAt: typeof viewer.createdAt === "string" ? viewer.createdAt : null,
    contributionYears: Array.isArray(years) ? years.filter((y) => Number.isInteger(y)).sort((a, b) => b - a) : [],
  };
}

/**
 * Flattens `contributionCalendar.weeks[].contributionDays[]` into a sorted,
 * de-duplicated list of { date, count }. Malformed days are dropped; a
 * missing calendar is treated as an incomplete response.
 */
export function parseContributionCalendar(data) {
  const collection = data?.viewer?.contributionsCollection;
  const calendar = collection?.contributionCalendar;
  if (!isObject(collection) || !isObject(calendar) || !Array.isArray(calendar.weeks)) {
    throw new GitHubResponseError("GitHub did not return contribution calendar data.");
  }
  const byDate = new Map();
  for (const week of calendar.weeks) {
    if (!isObject(week) || !Array.isArray(week.contributionDays)) continue;
    for (const day of week.contributionDays) {
      if (!isObject(day) || !isValidDateString(day.date)) continue;
      const count = Number(day.contributionCount);
      if (!Number.isInteger(count) || count < 0) continue;
      byDate.set(day.date, Math.max(count, byDate.get(day.date) ?? 0));
    }
  }
  const days = [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));
  return {
    totalContributions: Number.isInteger(calendar.totalContributions) ? calendar.totalContributions : days.reduce((s, d) => s + d.count, 0),
    hasRestrictedContributions: Boolean(collection.hasAnyRestrictedContributions),
    restrictedContributionsCount: Number.isInteger(collection.restrictedContributionsCount) ? collection.restrictedContributionsCount : 0,
    startedAt: collection.startedAt ?? null,
    endedAt: collection.endedAt ?? null,
    days,
  };
}

export async function fetchViewerProfile(token, { fetchImpl } = {}) {
  const { data, rateLimit } = await githubGraphQL({ token, query: VIEWER_PROFILE_QUERY, fetchImpl });
  return { profile: parseViewerProfile(data), rateLimit };
}

export async function fetchContributionYear(token, year, { fetchImpl, now = new Date() } = {}) {
  const variables = calendarVariablesForYear(year, now);
  const { data, rateLimit } = await githubGraphQL({ token, query: CONTRIBUTION_CALENDAR_QUERY, variables, fetchImpl });
  return { calendar: parseContributionCalendar(data), rateLimit };
}

/**
 * Fetches several contribution years sequentially, stopping early (with the
 * years fetched so far) if the remaining rate-limit budget runs low.
 */
export async function fetchContributionYears(token, years, { fetchImpl, now = new Date(), minRemaining = 50 } = {}) {
  const results = [];
  let lastRateLimit = null;
  for (const year of years) {
    if (lastRateLimit && lastRateLimit.remaining < minRemaining) {
      if (results.length === 0) throw new GitHubRateLimitError(lastRateLimit.resetAt);
      break;
    }
    const { calendar, rateLimit } = await fetchContributionYear(token, year, { fetchImpl, now });
    results.push({ year, calendar });
    lastRateLimit = rateLimit ?? lastRateLimit;
  }
  return { results, rateLimit: lastRateLimit, complete: results.length === years.length };
}
