import { headers } from "next/headers";
import { connection } from "next/server";
import { decryptAccessToken } from "@/lib/auth/tokens";
import { getDb } from "@/lib/database/client";
import { deleteExpiredSessions, getUsersDueForSync } from "@/lib/database/repositories";
import { isDatabaseConfigured, isEncryptionConfigured } from "@/lib/config/env";
import { safeEqual } from "@/lib/security/crypto";
import { clientKeyFromHeaders, limiters } from "@/lib/security/rate-limit";
import { syncUser } from "@/lib/sync/sync-user";

// Scheduled refresh endpoint. Call it from any scheduler (GitHub Actions
// workflow in .github/workflows, Vercel Cron, a system cron, …) with:
//   Authorization: Bearer $CRON_SECRET
// Each call syncs a bounded batch of users whose `next_sync_after` has passed;
// per-user exponential backoff lives in the sync engine.

const MAX_BATCH = 25;
const TIME_BUDGET_MS = 50_000;

async function handle() {
  await connection();
  const requestHeaders = await headers();
  const secret = process.env.CRON_SECRET;
  const auth = requestHeaders.get("authorization") ?? "";
  if (!secret || secret.length < 16 || !safeEqual(auth, `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!limiters.cron(`cron:${clientKeyFromHeaders(requestHeaders)}`).allowed) {
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }
  if (!isDatabaseConfigured() || !isEncryptionConfigured()) return Response.json({ error: "not_configured" }, { status: 503 });

  const started = Date.now();
  const db = await getDb();
  await deleteExpiredSessions(db);
  const due = await getUsersDueForSync(db, { limit: MAX_BATCH });
  const summary = { due: due.length, ok: 0, partial: 0, failed: 0, skipped: 0 };

  for (const { userId } of due) {
    if (Date.now() - started > TIME_BUDGET_MS) {
      summary.skipped += 1;
      continue;
    }
    try {
      const result = await syncUser({ db, userId, decryptToken: decryptAccessToken });
      if (result.status === "ok") summary.ok += 1;
      else if (result.status === "partial") summary.partial += 1;
      else summary.failed += 1;
    } catch {
      summary.failed += 1;
    }
  }
  return Response.json(summary, { headers: { "Cache-Control": "no-store" } });
}

export const POST = handle;
export const GET = handle;
