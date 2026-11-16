import "server-only";
import { getDb } from "../database/client.js";
import { getCurrentUser, isDemoSession } from "./session.js";

/**
 * Re-authenticates inside every Server Action (actions are public HTTP
 * endpoints, so they must never trust the page that rendered them).
 *
 * @returns {Promise<{ mode: "live", user: object, db: object } | { mode: "demo" } | null>}
 */
export async function getActionContext() {
  const user = await getCurrentUser();
  if (user) return { mode: "live", user, db: await getDb() };
  if (await isDemoSession()) return { mode: "demo" };
  return null;
}

export const DEMO_READ_ONLY = {
  ok: false,
  message: "This is the demo — connect GitHub to save changes to your own pet.",
};

export const NOT_SIGNED_IN = { ok: false, message: "Please sign in again." };
