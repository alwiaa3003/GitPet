import { headers } from "next/headers";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { getDb } from "@/lib/database/client";
import { clientKeyFromHeaders, limiters } from "@/lib/security/rate-limit";
import { validateGitHubLogin } from "@/lib/validation";
import { demoWidgetCard, loadWidgetCard } from "@/lib/widget/data";
import { WIDGET_THEMES, renderPetWidget, renderUnavailableWidget } from "@/lib/widget/render";

// Public README widget: GET /api/pet/<github-login>[.svg][?theme=dark]
//
// Returns a script-free SVG built from cached data. Private and unknown pets
// get the same neutral card (no account enumeration).

const SVG_HEADERS = {
  "Content-Type": "image/svg+xml; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  // Even if opened directly, the SVG may not run scripts or load anything.
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

const PUBLIC_CACHE = "public, max-age=1800, s-maxage=1800, stale-while-revalidate=86400";
const SHORT_CACHE = "public, max-age=300, s-maxage=300";
const NO_STORE = "private, no-store";

function svg(body, { status = 200, cache = PUBLIC_CACHE, extra = {} } = {}) {
  return new Response(body, { status, headers: { ...SVG_HEADERS, "Cache-Control": cache, ...extra } });
}

export async function GET(request, { params }) {
  await connection();
  const { username: raw } = await params;
  const theme = WIDGET_THEMES.includes(request.nextUrl.searchParams.get("theme"))
    ? request.nextUrl.searchParams.get("theme")
    : "light";

  const limit = limiters.widget(`widget:${clientKeyFromHeaders(await headers())}`);
  if (!limit.allowed) {
    return svg(renderUnavailableWidget({ theme }), {
      status: 429,
      cache: "no-store",
      extra: { "Retry-After": String(limit.retryAfterSeconds) },
    });
  }

  const username = String(raw ?? "").replace(/\.svg$/i, "");
  if (username === "_demo") return svg(renderPetWidget(demoWidgetCard(), { theme }), { cache: SHORT_CACHE });

  const login = validateGitHubLogin(username);
  if (!login.ok || !isDatabaseConfigured()) return svg(renderUnavailableWidget({ theme }), { cache: SHORT_CACHE });

  try {
    const preview = request.nextUrl.searchParams.get("preview") === "1";
    const viewer = preview ? await getCurrentUser() : null;
    const result = await loadWidgetCard(await getDb(), login.value, { viewerUserId: viewer?.id ?? null, preview });
    if (result.status !== "ok") return svg(renderUnavailableWidget({ theme }), { cache: SHORT_CACHE });
    // Owner previews of a private widget must never be cached publicly.
    return svg(renderPetWidget(result.card, { theme }), { cache: result.isOwnerPreview || preview ? NO_STORE : PUBLIC_CACHE });
  } catch (error) {
    console.error("[widget] render failed:", error?.name ?? "Error");
    return svg(renderUnavailableWidget({ theme }), { status: 503, cache: "no-store" });
  }
}
