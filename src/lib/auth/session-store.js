// Database-backed sessions (framework-independent, unit-tested).
//
// The cookie holds a random 256-bit token; the database stores only its
// SHA-256 hash. Sessions last 30 days and slide forward when used within the
// last 15 days, so active users stay signed in across visits.

import {
  deleteSession,
  extendSession,
  getSessionWithUser,
  insertSession,
} from "../database/repositories.js";
import { generateToken, sha256 } from "../security/crypto.js";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_WHEN_REMAINING_MS = 15 * 24 * 60 * 60 * 1000;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

export async function createSession(db, userId, now = new Date()) {
  const token = generateToken(32);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await insertSession(db, { id: sha256(token), userId, expiresAt });
  return { token, expiresAt };
}

/**
 * @returns {Promise<null | { user: object, session: object, refreshed: boolean }>}
 */
export async function validateSessionToken(db, token, now = new Date()) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return null;
  const id = sha256(token);
  const row = await getSessionWithUser(db, id);
  if (!row) return null;
  const expiresAt = new Date(row.session.expiresAt);
  if (expiresAt <= now) {
    await deleteSession(db, id);
    return null;
  }
  let refreshed = false;
  if (expiresAt.getTime() - now.getTime() < REFRESH_WHEN_REMAINING_MS) {
    const next = new Date(now.getTime() + SESSION_TTL_MS);
    await extendSession(db, id, next);
    row.session.expiresAt = next;
    refreshed = true;
  }
  return { user: row.user, session: row.session, refreshed };
}

export async function invalidateSessionToken(db, token) {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) return;
  await deleteSession(db, sha256(token));
}
