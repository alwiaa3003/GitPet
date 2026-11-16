// The exact GraphQL documents GitPet sends to https://api.github.com/graphql.
// The GraphQL Lab imports these constants, so what users read there is
// always what the app actually runs.

/** Step 1 — who is the viewer, and which years have contributions? */
export const VIEWER_PROFILE_QUERY = `query ViewerProfile {
  viewer {
    databaseId
    login
    name
    avatarUrl(size: 160)
    url
    bio
    createdAt
    contributionsCollection {
      contributionYears
    }
  }
  rateLimit {
    cost
    remaining
    resetAt
  }
}`;

/**
 * Step 2 — the contribution calendar for one window (at most one year, a
 * GitHub limit). Called once per contribution year, with variables.
 */
export const CONTRIBUTION_CALENDAR_QUERY = `query ContributionCalendar($from: DateTime!, $to: DateTime!) {
  viewer {
    login
    contributionsCollection(from: $from, to: $to) {
      startedAt
      endedAt
      hasAnyRestrictedContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          firstDay
          contributionDays {
            date
            weekday
            contributionCount
          }
        }
      }
    }
  }
  rateLimit {
    cost
    remaining
    resetAt
  }
}`;

/** Variables for a calendar year, clamped so `to` is never in the future. */
export function calendarVariablesForYear(year, now = new Date()) {
  const from = new Date(Date.UTC(year, 0, 1, 0, 0, 0));
  const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const to = endOfYear < now ? endOfYear : now;
  return { from: from.toISOString(), to: to.toISOString() };
}
