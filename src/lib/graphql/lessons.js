// Educational content for the GraphQL Lab. The queries themselves are
// imported from lib/github/queries.js so the lab always shows what runs.

export const CALENDAR_FIELDS = [
  {
    name: "query",
    label: "query ContributionCalendar(...)",
    depth: 0,
    type: "Operation",
    description:
      "An operation of type query (read-only). Naming it ContributionCalendar helps with debugging and logs. The parentheses declare the variables the operation accepts.",
    usedFor: "Sent once per contribution year during a sync.",
  },
  {
    name: "$from",
    label: "$from: DateTime!",
    depth: 1,
    type: "Variable",
    description:
      "A variable of type DateTime. The ! means it is required. Values are sent separately from the query text in a JSON 'variables' object — never pasted into the query string.",
    usedFor: "January 1st of the year being fetched (UTC).",
  },
  {
    name: "viewer",
    depth: 1,
    type: "User!",
    description: "The root field for whoever owns the access token. No username argument is needed — the token identifies you.",
    usedFor: "Ensures GitPet can only ever read the signed-in user's own data.",
  },
  {
    name: "contributionsCollection",
    label: "contributionsCollection(from:, to:)",
    depth: 2,
    type: "ContributionsCollection!",
    description:
      "A summary of contributions within a time window. GitHub limits a window to at most one year, which is why GitPet asks one year at a time.",
    usedFor: "Building complete history so the longest streak is accurate.",
  },
  {
    name: "hasAnyRestrictedContributions",
    depth: 3,
    type: "Boolean!",
    description:
      "True when the calendar includes private contributions that GitHub only reports as anonymous counts (no repository details).",
    usedFor: "Showing a note that totals include private activity.",
  },
  {
    name: "contributionCalendar",
    depth: 3,
    type: "ContributionCalendar!",
    description: "The data behind the green squares on your GitHub profile.",
    usedFor: "Everything: streaks, statistics, heatmap, evolution.",
  },
  {
    name: "totalContributions",
    depth: 4,
    type: "Int!",
    description:
      "Total contributions in the window. Contributions include commits to default branches, pull requests, reviews, issues, discussions and more — not just commits.",
    usedFor: "Cross-checking the sum of daily counts.",
  },
  {
    name: "weeks",
    depth: 4,
    type: "[ContributionCalendarWeek!]!",
    description: "A list of weeks, each starting on Sunday. The first and last week may be partial.",
    usedFor: "Flattened into a list of days, then de-duplicated.",
  },
  {
    name: "contributionDays",
    depth: 5,
    type: "[ContributionCalendarDay!]!",
    description: "The days of one week. Nested fields like these are why GraphQL responses mirror the query's shape.",
    usedFor: "Each day becomes one heatmap square.",
  },
  {
    name: "date",
    depth: 6,
    type: "Date!",
    description: "A calendar date like 2024-03-05 (no time component).",
    usedFor: "Streaks compare calendar dates, never timestamps.",
  },
  {
    name: "contributionCount",
    depth: 6,
    type: "Int!",
    description: "How many contributions happened on that date. A day with one or more counts as an active day.",
    usedFor: "Active days, totals, XP and heatmap intensity.",
  },
  {
    name: "rateLimit",
    depth: 1,
    type: "RateLimit",
    description:
      "How many GraphQL points remain this hour and when the budget resets. Each query costs points based on its complexity.",
    usedFor: "GitPet stops early and retries later if the budget runs low.",
  },
];

export const EXAMPLE_VARIABLES = `{
  "from": "2024-01-01T00:00:00.000Z",
  "to": "2024-12-31T23:59:59.000Z"
}`;

export const EXAMPLE_RESPONSE = `{
  "data": {
    "viewer": {
      "login": "octo-dev",
      "contributionsCollection": {
        "startedAt": "2024-01-01T00:00:00Z",
        "endedAt": "2024-12-31T23:59:59Z",
        "hasAnyRestrictedContributions": false,
        "restrictedContributionsCount": 0,
        "contributionCalendar": {
          "totalContributions": 1234,
          "weeks": [
            {
              "firstDay": "2023-12-31",
              "contributionDays": [
                { "date": "2024-01-01", "weekday": 1, "contributionCount": 3 },
                { "date": "2024-01-02", "weekday": 2, "contributionCount": 0 }
              ]
            }
          ]
        }
      }
    },
    "rateLimit": { "cost": 1, "remaining": 4998, "resetAt": "2024-12-31T21:00:00Z" }
  }
}`;

export const REST_EXAMPLE = `# REST: several round trips, fixed response shapes
GET /user                       → 30+ profile fields
GET /users/octo-dev/events      → recent events only (90 days)
… and still no contribution calendar endpoint

# GraphQL: one request, exactly the fields you ask for
POST /graphql  { query, variables }`;

export const SIMPLE_QUERY = `query {
  viewer {
    login
    name
  }
}`;

export const SIMPLE_RESPONSE = `{
  "data": {
    "viewer": {
      "login": "octo-dev",
      "name": "Octo Developer"
    }
  }
}`;

export const ERROR_EXAMPLE = `{
  "data": null,
  "errors": [
    {
      "type": "RATE_LIMITED",
      "message": "API rate limit exceeded for user ID 1."
    }
  ]
}`;

export const COMMON_ERRORS = [
  {
    title: "401 Bad credentials",
    body: "The token was revoked or expired. GitPet marks the account as needing reconnection and stops background syncs until you sign in again.",
  },
  {
    title: "RATE_LIMITED / HTTP 403 or 429",
    body: "You've used your hourly budget (5,000 points for user tokens) or hit a secondary limit. GitPet backs off exponentially and waits until the reset time.",
  },
  {
    title: "Partial data with an errors array",
    body: "GraphQL can return HTTP 200 with both data and errors. GitPet treats any error as a failed fetch so it never stores an incomplete calendar.",
  },
  {
    title: "Window too long",
    body: "contributionsCollection rejects from/to ranges longer than a year. That's why history is fetched one year at a time.",
  },
];
