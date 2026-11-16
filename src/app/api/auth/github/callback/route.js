import { ArcticFetchError, OAuth2RequestError } from "arctic";
import { cookies, headers } from "next/headers";
import { NextResponse, after, connection } from "next/server";
import { getGitHubOAuthClient } from "@/lib/auth/github-oauth";
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE, safeNextPath } from "@/lib/auth/cookies";
import { startSession } from "@/lib/auth/session";
import { decryptAccessToken, encryptAccessToken } from "@/lib/auth/tokens";
import { getAppUrl, isAuthConfigured } from "@/lib/config/env";
import { getDb } from "@/lib/database/client";
import { upsertGitHubUser } from "@/lib/database/repositories";
import { fetchViewerProfile } from "@/lib/github/contributions";
import { safeEqual } from "@/lib/security/crypto";
import { clientKeyFromHeaders, limiters } from "@/lib/security/rate-limit";
import { syncUser } from "@/lib/sync/sync-user";

function fail(code) {
  return NextResponse.redirect(new URL(`/signin?error=${code}`, getAppUrl()));
}

// Step 2 of GitHub OAuth: verify `state`, exchange the code for a token,
// identify the user via GraphQL, store the token encrypted, start a session.
export async function GET(request) {
  await connection(); // always run per request — never prerender auth
  if (!isAuthConfigured()) return fail("not_configured");
  const limit = limiters.auth(`auth:${clientKeyFromHeaders(await headers())}`);
  if (!limit.allowed) return fail("rate_limited");

  const params = request.nextUrl.searchParams;
  if (params.get("error")) return fail("denied"); // user cancelled on GitHub

  const code = params.get("code");
  const state = params.get("state");
  const store = await cookies();
  const storedState = store.get(OAUTH_STATE_COOKIE)?.value;
  const next = safeNextPath(store.get(OAUTH_NEXT_COOKIE)?.value);
  store.delete(OAUTH_STATE_COOKIE);
  store.delete(OAUTH_NEXT_COOKIE);

  if (!code || !state || !storedState || !safeEqual(state, storedState)) return fail("state_mismatch");

  let accessToken;
  let scope = "";
  try {
    const tokens = await getGitHubOAuthClient().validateAuthorizationCode(code);
    accessToken = tokens.accessToken();
    scope = tokens.hasScopes() ? tokens.scopes().join(",") : "";
  } catch (error) {
    if (error instanceof OAuth2RequestError) return fail("invalid_code");
    if (error instanceof ArcticFetchError) return fail("github_unreachable");
    console.error("[auth] token exchange failed:", error?.name ?? "Error");
    return fail("unknown");
  }

  let userId;
  try {
    const { profile } = await fetchViewerProfile(accessToken);
    const db = await getDb();
    const user = await upsertGitHubUser(db, { profile, encryptedToken: encryptAccessToken(accessToken), scope });
    userId = user.id;
    await startSession(db, user.id);
  } catch (error) {
    console.error("[auth] sign-in failed:", error?.name ?? "Error", error?.code ?? "");
    return fail("signin_failed");
  }

  // First contribution sync runs after the redirect is sent.
  after(async () => {
    try {
      await syncUser({ db: await getDb(), userId, decryptToken: decryptAccessToken });
    } catch (error) {
      console.error("[sync] initial sync failed:", error?.name ?? "Error");
    }
  });

  return NextResponse.redirect(new URL(next, getAppUrl()));
}
