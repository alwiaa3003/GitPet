import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { githubGraphQL } from "../src/lib/github/client.js";
import {
  fetchContributionYears,
  fetchViewerProfile,
  parseContributionCalendar,
  parseViewerProfile,
} from "../src/lib/github/contributions.js";
import { GitHubAuthError, GitHubError, GitHubRateLimitError, GitHubResponseError } from "../src/lib/github/errors.js";
import { CONTRIBUTION_CALENDAR_QUERY, calendarVariablesForYear } from "../src/lib/github/queries.js";
import { calendarBody, jsonResponse, viewerProfileBody } from "./helpers.js";

const TOKEN = "gho_test_token_value";
const ok = (body) => async () => jsonResponse(body);

describe("githubGraphQL client", () => {
  it("sends a POST with the bearer token, query and variables", async () => {
    let captured;
    await githubGraphQL({
      token: TOKEN,
      query: CONTRIBUTION_CALENDAR_QUERY,
      variables: { from: "a", to: "b" },
      fetchImpl: async (url, init) => {
        captured = { url, init };
        return jsonResponse({ data: { viewer: {} } });
      },
    });
    assert.equal(captured.url, "https://api.github.com/graphql");
    assert.equal(captured.init.method, "POST");
    assert.equal(captured.init.headers.Authorization, `bearer ${TOKEN}`);
    const body = JSON.parse(captured.init.body);
    assert.deepEqual(body.variables, { from: "a", to: "b" });
    assert.ok(!body.query.includes('"a"'), "variables are not interpolated into the query");
  });

  it("returns data and rate limit information on success", async () => {
    const { data, rateLimit } = await githubGraphQL({ token: TOKEN, query: "q", fetchImpl: ok(viewerProfileBody()) });
    assert.equal(data.viewer.login, "octo-dev");
    assert.equal(rateLimit.remaining, 4999);
  });

  it("maps HTTP 401 to GitHubAuthError", async () => {
    await assert.rejects(
      githubGraphQL({ token: TOKEN, query: "q", fetchImpl: async () => jsonResponse({ message: "Bad credentials" }, { status: 401 }) }),
      GitHubAuthError,
    );
  });

  it("maps rate limit responses to GitHubRateLimitError with a reset time", async () => {
    const error = await githubGraphQL({
      token: TOKEN,
      query: "q",
      fetchImpl: async () =>
        jsonResponse({}, { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1718456400" } }),
    }).catch((e) => e);
    assert.ok(error instanceof GitHubRateLimitError);
    assert.equal(error.resetAt, "2024-06-15T13:00:00.000Z");

    await assert.rejects(
      githubGraphQL({ token: TOKEN, query: "q", fetchImpl: ok({ errors: [{ type: "RATE_LIMITED", message: "x" }] }) }),
      GitHubRateLimitError,
    );
    await assert.rejects(
      githubGraphQL({ token: TOKEN, query: "q", fetchImpl: async () => jsonResponse({}, { status: 429 }) }),
      GitHubRateLimitError,
    );
  });

  it("treats GraphQL errors and malformed bodies as invalid responses", async () => {
    await assert.rejects(
      githubGraphQL({ token: TOKEN, query: "q", fetchImpl: ok({ data: { viewer: null }, errors: [{ type: "NOT_FOUND" }] }) }),
      GitHubResponseError,
    );
    await assert.rejects(
      githubGraphQL({ token: TOKEN, query: "q", fetchImpl: async () => new Response("<html>", { status: 200 }) }),
      GitHubResponseError,
    );
    await assert.rejects(githubGraphQL({ token: TOKEN, query: "q", fetchImpl: ok({}) }), GitHubResponseError);
  });

  it("wraps network failures without leaking the token", async () => {
    const error = await githubGraphQL({
      token: TOKEN,
      query: "q",
      fetchImpl: async () => {
        throw new TypeError("fetch failed");
      },
    }).catch((e) => e);
    assert.ok(error instanceof GitHubError);
    assert.equal(error.code, "GITHUB_NETWORK");
    assert.ok(!error.message.includes(TOKEN));
  });

  it("refuses to call GitHub without a token", async () => {
    await assert.rejects(githubGraphQL({ token: "", query: "q", fetchImpl: ok({}) }), GitHubAuthError);
  });
});

describe("response parsing", () => {
  it("parses the viewer profile", () => {
    const profile = parseViewerProfile(viewerProfileBody({ years: [2022, 2024, 2023] }).data);
    assert.equal(profile.githubId, 4242);
    assert.deepEqual(profile.contributionYears, [2024, 2023, 2022]);
  });

  it("rejects an invalid profile", () => {
    assert.throws(() => parseViewerProfile({ viewer: { login: 5 } }), GitHubResponseError);
  });

  it("flattens weeks into sorted, de-duplicated days", () => {
    const body = calendarBody({ "2024-01-02": 3, "2024-01-01": 1 });
    body.data.viewer.contributionsCollection.contributionCalendar.weeks.push({
      contributionDays: [
        { date: "2024-01-01", contributionCount: 1 }, // duplicate
        { date: "not-a-date", contributionCount: 9 },
        { date: "2024-01-05", contributionCount: -2 },
      ],
    });
    const calendar = parseContributionCalendar(body.data);
    assert.deepEqual(calendar.days, [
      { date: "2024-01-01", count: 1 },
      { date: "2024-01-02", count: 3 },
    ]);
    assert.equal(calendar.totalContributions, 4);
  });

  it("handles an empty contribution calendar", () => {
    const calendar = parseContributionCalendar(calendarBody({}).data);
    assert.deepEqual(calendar.days, []);
    assert.equal(calendar.totalContributions, 0);
  });

  it("rejects responses with missing contribution information", () => {
    assert.throws(() => parseContributionCalendar({ viewer: { contributionsCollection: {} } }), GitHubResponseError);
    assert.throws(() => parseContributionCalendar({ viewer: null }), GitHubResponseError);
  });

  it("reports private (restricted) contributions", () => {
    const body = calendarBody({ "2024-01-01": 2 });
    body.data.viewer.contributionsCollection.hasAnyRestrictedContributions = true;
    body.data.viewer.contributionsCollection.restrictedContributionsCount = 7;
    const calendar = parseContributionCalendar(body.data);
    assert.equal(calendar.hasRestrictedContributions, true);
    assert.equal(calendar.restrictedContributionsCount, 7);
  });
});

describe("fetching", () => {
  it("fetches the profile", async () => {
    const { profile } = await fetchViewerProfile(TOKEN, { fetchImpl: ok(viewerProfileBody()) });
    assert.equal(profile.login, "octo-dev");
  });

  it("clamps the calendar window so it never reaches into the future", () => {
    const vars = calendarVariablesForYear(2024, new Date("2024-06-15T12:00:00Z"));
    assert.equal(vars.from, "2024-01-01T00:00:00.000Z");
    assert.equal(vars.to, "2024-06-15T12:00:00.000Z");
    assert.equal(calendarVariablesForYear(2023, new Date("2024-06-15T12:00:00Z")).to, "2023-12-31T23:59:59.000Z");
  });

  it("stops fetching older years when the rate-limit budget runs low", async () => {
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      return jsonResponse(calendarBody({ "2024-01-01": 1 }, { remaining: 10 }));
    };
    const result = await fetchContributionYears(TOKEN, [2024, 2023, 2022], { fetchImpl, minRemaining: 50 });
    assert.equal(calls, 1);
    assert.equal(result.complete, false);
    assert.equal(result.results.length, 1);
  });
});
