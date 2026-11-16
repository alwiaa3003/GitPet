import { createDatabase } from "../src/lib/database/connection.js";
import { addDays } from "../src/lib/utils/dates.js";

/** Fresh in-memory PGlite database with all migrations applied. */
export async function createTestDb() {
  return createDatabase("pglite:", { migrate: true });
}

export function jsonResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}

export function profileFixture(overrides = {}) {
  return {
    githubId: 4242,
    login: "octo-dev",
    name: "Octo Dev",
    avatarUrl: "https://avatars.githubusercontent.com/u/4242",
    profileUrl: "https://github.com/octo-dev",
    ...overrides,
  };
}

export function viewerProfileBody({ databaseId = 4242, login = "octo-dev", years = [2024] } = {}) {
  return {
    data: {
      viewer: {
        databaseId,
        login,
        name: "Octo Dev",
        avatarUrl: "https://avatars.githubusercontent.com/u/4242",
        url: `https://github.com/${login}`,
        bio: null,
        createdAt: "2020-01-01T00:00:00Z",
        contributionsCollection: { contributionYears: years },
      },
      rateLimit: { cost: 1, remaining: 4999, resetAt: "2024-06-15T13:00:00Z" },
    },
  };
}

/** Builds a calendar response from a { date: count } map, grouped into weeks. */
export function calendarBody(dayCounts, { remaining = 4990 } = {}) {
  const dates = Object.keys(dayCounts).sort();
  const weeks = [];
  for (let i = 0; i < dates.length; i += 7) {
    weeks.push({
      firstDay: dates[i],
      contributionDays: dates.slice(i, i + 7).map((date) => ({ date, weekday: 0, contributionCount: dayCounts[date] })),
    });
  }
  return {
    data: {
      viewer: {
        login: "octo-dev",
        contributionsCollection: {
          startedAt: "2024-01-01T00:00:00Z",
          endedAt: "2024-12-31T23:59:59Z",
          hasAnyRestrictedContributions: false,
          restrictedContributionsCount: 0,
          contributionCalendar: {
            totalContributions: Object.values(dayCounts).reduce((a, b) => a + b, 0),
            weeks,
          },
        },
      },
      rateLimit: { cost: 1, remaining, resetAt: "2024-06-15T13:00:00Z" },
    },
  };
}

/** { date: count } for `length` consecutive active days ending at `end`. */
export function streakMap(end, length, count = 1) {
  const out = {};
  for (let i = 0; i < length; i += 1) out[addDays(end, -i)] = count;
  return out;
}

/** A fetch mock that answers GitPet's two queries. */
export function githubFetchMock({ profile = viewerProfileBody(), calendars = {}, onCall } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, headers: init.headers });
    onCall?.(body);
    if (body.query.includes("ViewerProfile")) return jsonResponse(profile);
    const year = Number(body.variables.from.slice(0, 4));
    return jsonResponse(calendarBody(calendars[year] ?? {}));
  };
  return { fetchImpl, calls };
}
