import "server-only";
import { GitHub } from "arctic";
import { getAppUrl } from "../config/env.js";

// GitPet reads the contribution calendar, which is available to any OAuth
// token without extra scopes. Requesting no scopes gives GitPet read-only
// access to public profile information — the minimum possible permission.
export const GITHUB_SCOPES = [];

export function getGitHubCallbackUrl() {
  return `${getAppUrl()}/api/auth/github/callback`;
}

export function getGitHubOAuthClient() {
  return new GitHub(process.env.GITHUB_CLIENT_ID, process.env.GITHUB_CLIENT_SECRET, getGitHubCallbackUrl());
}

/**
 * Revokes GitPet's authorization for a token (used when a user disconnects).
 * Best effort: failures are ignored because local data is deleted anyway.
 */
export async function revokeGitHubGrant(accessToken) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret || !accessToken) return false;
  try {
    const response = await fetch(`https://api.github.com/applications/${encodeURIComponent(clientId)}/grant`, {
      method: "DELETE",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "GitPet",
      },
      body: JSON.stringify({ access_token: accessToken }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.status === 204;
  } catch {
    return false;
  }
}
