"use server";

import { refresh } from "next/cache";
import { DEMO_READ_ONLY, NOT_SIGNED_IN, getActionContext } from "@/lib/auth/action-context";
import { decryptAccessToken } from "@/lib/auth/tokens";
import { SYNC_RULES } from "@/lib/progression/config";
import { limiters } from "@/lib/security/rate-limit";
import { syncUser } from "@/lib/sync/sync-user";

const MESSAGES = {
  ok: "Contributions refreshed!",
  partial: "Refreshed recent activity. Older history will finish syncing shortly.",
  throttled: "Mochi just checked a moment ago — try again in a minute.",
  reauth: "GitHub access expired. Please reconnect your account.",
  no_account: "No GitHub account is linked.",
  rate_limit: "GitHub's API is busy right now. GitPet will retry automatically.",
  error: "GitHub couldn't be reached. GitPet will retry automatically.",
};

export async function refreshContributions() {
  const ctx = await getActionContext();
  if (!ctx) return NOT_SIGNED_IN;
  if (ctx.mode === "demo") return DEMO_READ_ONLY;

  const limit = limiters.refresh(`refresh:${ctx.user.id}`);
  if (!limit.allowed) return { ok: false, message: MESSAGES.throttled };

  const result = await syncUser({
    db: ctx.db,
    userId: ctx.user.id,
    decryptToken: decryptAccessToken,
    minIntervalMs: SYNC_RULES.manualCooldownSeconds * 1000,
  });
  refresh();
  const message = result.error === "rate_limit" ? MESSAGES.rate_limit : MESSAGES[result.status] ?? MESSAGES.error;
  return { ok: result.status === "ok" || result.status === "partial", status: result.status, message };
}
