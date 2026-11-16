// Minimal server-side GitHub GraphQL client.
//
// - Queries are static documents; dynamic values travel as GraphQL variables,
//   never through string interpolation.
// - The token is only placed in the Authorization header and is never logged
//   or included in thrown errors.
// - HTTP status codes and GraphQL error types are mapped to typed errors.

import { GitHubAuthError, GitHubError, GitHubRateLimitError, GitHubResponseError } from "./errors.js";

export const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const DEFAULT_TIMEOUT_MS = 15_000;

function resetFromHeaders(headers) {
  const reset = headers?.get?.("x-ratelimit-reset");
  if (reset && /^\d+$/.test(reset)) return new Date(Number(reset) * 1000).toISOString();
  const retryAfter = headers?.get?.("retry-after");
  if (retryAfter && /^\d+$/.test(retryAfter)) return new Date(Date.now() + Number(retryAfter) * 1000).toISOString();
  return null;
}

/**
 * Executes a GraphQL document for the token's owner.
 *
 * @param {object} args
 * @param {string} args.token
 * @param {string} args.query
 * @param {object} [args.variables]
 * @param {typeof fetch} [args.fetchImpl]
 * @param {number} [args.timeoutMs]
 * @returns {Promise<{ data: object, rateLimit: { remaining:number, resetAt:string, cost:number } | null }>}
 */
export async function githubGraphQL({ token, query, variables = {}, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!token) throw new GitHubAuthError("No GitHub token is available.");

  let response;
  try {
    response = await fetchImpl(GITHUB_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
        "User-Agent": "GitPet",
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (cause) {
    throw new GitHubError("Could not reach GitHub. Please try again shortly.", { code: "GITHUB_NETWORK", cause });
  }

  if (response.status === 401) throw new GitHubAuthError(undefined, { status: 401 });

  const remainingHeader = response.headers?.get?.("x-ratelimit-remaining");
  if (response.status === 429 || (response.status === 403 && remainingHeader === "0")) {
    throw new GitHubRateLimitError(resetFromHeaders(response.headers), { status: response.status });
  }
  if (response.status === 403) {
    // Secondary rate limits also use 403 with a retry-after header.
    if (response.headers?.get?.("retry-after")) {
      throw new GitHubRateLimitError(resetFromHeaders(response.headers), { status: 403 });
    }
    throw new GitHubAuthError("GitHub refused the request. Please reconnect your account.", { status: 403 });
  }
  if (!response.ok) {
    throw new GitHubError(`GitHub responded with HTTP ${response.status}.`, { code: "GITHUB_HTTP", status: response.status });
  }

  let body;
  try {
    body = await response.json();
  } catch (cause) {
    throw new GitHubResponseError("GitHub returned a response that was not JSON.", { cause });
  }
  if (!body || typeof body !== "object") throw new GitHubResponseError();

  if (Array.isArray(body.errors) && body.errors.length > 0) {
    const types = body.errors.map((e) => e?.type);
    if (types.includes("RATE_LIMITED")) throw new GitHubRateLimitError(body.data?.rateLimit?.resetAt ?? null);
    if (types.includes("FORBIDDEN") || types.includes("UNAUTHORIZED")) throw new GitHubAuthError();
    // Partial data is still an error for GitPet: calendars must be complete.
    throw new GitHubResponseError("GitHub could not complete the query.", { code: "GITHUB_GRAPHQL" });
  }
  if (!body.data || typeof body.data !== "object") throw new GitHubResponseError();

  const rl = body.data.rateLimit;
  const rateLimit =
    rl && typeof rl.remaining === "number" ? { remaining: rl.remaining, resetAt: rl.resetAt ?? null, cost: rl.cost ?? 1 } : null;

  return { data: body.data, rateLimit };
}
