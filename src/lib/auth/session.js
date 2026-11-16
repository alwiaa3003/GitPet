import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { isDatabaseConfigured, isEncryptionConfigured } from "../config/env.js";
import { getDb } from "../database/client.js";
import { DEMO_COOKIE, SESSION_COOKIE, SESSION_COOKIE_NAMES, sessionCookieOptions } from "./cookies.js";
import { createSession, invalidateSessionToken, validateSessionToken } from "./session-store.js";

// Validating an existing session needs only the database; GitHub OAuth
// credentials are needed to *start* a sign-in, not to recognise one.
const sessionsAvailable = () => isDatabaseConfigured() && isEncryptionConfigured();

async function readSessionToken() {
  const store = await cookies();
  for (const name of SESSION_COOKIE_NAMES) {
    const value = store.get(name)?.value;
    if (value) return value;
  }
  return null;
}

/**
 * The Data Access Layer entry point: resolves the signed-in user for this
 * request (deduplicated with React cache). Returns a narrow user object —
 * never tokens.
 */
export const getCurrentUser = cache(async () => {
  if (!sessionsAvailable()) return null;
  const token = await readSessionToken();
  if (!token) return null;
  // Expiry checks use the current time: never evaluate during prerendering.
  await connection();
  try {
    const db = await getDb();
    const result = await validateSessionToken(db, token);
    if (!result) return null;
    const { user } = result;
    return {
      id: user.id,
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      profileUrl: user.profileUrl,
    };
  } catch (error) {
    console.error("[auth] session lookup failed:", error?.name ?? "Error");
    return null;
  }
});

export const isDemoSession = cache(async () => {
  const store = await cookies();
  return store.get(DEMO_COOKIE)?.value === "1";
});

/** Must be called from a Route Handler or Server Action (cookies are writable there). */
export async function startSession(db, userId) {
  const { token, expiresAt } = await createSession(db, userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
  store.delete(DEMO_COOKIE);
}

export async function endSession() {
  const token = await readSessionToken();
  if (token && sessionsAvailable()) {
    try {
      await invalidateSessionToken(await getDb(), token);
    } catch {
      // The cookie is cleared below regardless.
    }
  }
  const store = await cookies();
  for (const name of SESSION_COOKIE_NAMES) store.delete(name);
  store.delete(DEMO_COOKIE);
}
