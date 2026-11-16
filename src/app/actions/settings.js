"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { DEMO_READ_ONLY, NOT_SIGNED_IN, getActionContext } from "@/lib/auth/action-context";
import { revokeGitHubGrant } from "@/lib/auth/github-oauth";
import { endSession } from "@/lib/auth/session";
import { decryptAccessToken } from "@/lib/auth/tokens";
import { deleteUser, getOAuthAccount, updatePreferences } from "@/lib/database/repositories";
import { recomputeUser } from "@/lib/sync/sync-user";
import { parseCheckbox, validateTimeZone } from "@/lib/validation";

export async function updateTimeZone(_previous, formData) {
  const parsed = validateTimeZone(formData.get("timeZone"));
  if (!parsed.ok) return { ok: false, message: parsed.error };
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  await updatePreferences(ctx.db, ctx.user.id, { timeZone: parsed.value });
  // Streaks depend on "today", so recompute with the new zone (no GitHub call).
  await recomputeUser({ db: ctx.db, userId: ctx.user.id, recordEvents: false });
  refresh();
  return { ok: true, message: `Time zone set to ${parsed.value}.` };
}

export async function updateWidgetSettings(_previous, formData) {
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  await updatePreferences(ctx.db, ctx.user.id, {
    widgetPublic: parseCheckbox(formData.get("widgetPublic")),
    widgetShowStreak: parseCheckbox(formData.get("widgetShowStreak")),
    widgetShowTotal: parseCheckbox(formData.get("widgetShowTotal")),
  });
  refresh();
  return { ok: true, message: "Widget privacy saved." };
}

/**
 * Deletes the account and all GitPet data, revokes the OAuth grant on GitHub
 * (best effort) and signs out. Requires typing the GitHub login to confirm.
 */
export async function disconnectAccount(_previous, formData) {
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  const confirmation = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (confirmation !== ctx.user.login.toLowerCase()) {
    return { ok: false, message: `Type ${ctx.user.login} to confirm.` };
  }

  const account = await getOAuthAccount(ctx.db, ctx.user.id);
  if (account) {
    try {
      await revokeGitHubGrant(decryptAccessToken(account.accessTokenEncrypted));
    } catch {
      // Revocation is best effort; the user can also revoke on GitHub.
    }
  }
  await deleteUser(ctx.db, ctx.user.id);
  await endSession();
  redirect("/?disconnected=1");
}
