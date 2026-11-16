import { generateState } from "arctic";
import { cookies, headers } from "next/headers";
import { NextResponse, connection } from "next/server";
import { GITHUB_SCOPES, getGitHubOAuthClient } from "@/lib/auth/github-oauth";
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE, safeNextPath, shortLivedCookieOptions } from "@/lib/auth/cookies";
import { getAppUrl, isAuthConfigured } from "@/lib/config/env";
import { clientKeyFromHeaders, limiters } from "@/lib/security/rate-limit";

// Step 1 of GitHub OAuth: create a random `state` (CSRF protection), store it
// in a short-lived HttpOnly cookie and redirect to GitHub's consent screen.
export async function GET(request) {
  await connection(); // always run per request — never prerender auth
  const appUrl = getAppUrl();
  if (!isAuthConfigured()) {
    return NextResponse.redirect(new URL("/signin?error=not_configured", appUrl));
  }
  const limit = limiters.auth(`auth:${clientKeyFromHeaders(await headers())}`);
  if (!limit.allowed) {
    return NextResponse.redirect(new URL("/signin?error=rate_limited", appUrl));
  }

  const state = generateState();
  const url = getGitHubOAuthClient().createAuthorizationURL(state, GITHUB_SCOPES);
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));

  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, state, shortLivedCookieOptions(600));
  store.set(OAUTH_NEXT_COOKIE, next, shortLivedCookieOptions(600));
  return NextResponse.redirect(url);
}
