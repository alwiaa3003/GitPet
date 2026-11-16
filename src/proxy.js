import { NextResponse } from "next/server";
import { DEMO_COOKIE, SESSION_COOKIE_NAMES, sessionCookieOptions } from "./lib/auth/cookies.js";
import { isProtectedPath } from "./components/layout/navigation.js";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

// Optimistic auth check (cookie presence only). The authoritative check is
// the session lookup in the Data Access Layer (lib/auth/session.js), which
// every protected page and Server Action performs.
export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const sessionCookie = SESSION_COOKIE_NAMES.map((name) => request.cookies.get(name)).find(Boolean);
  const hasDemo = request.cookies.get(DEMO_COOKIE)?.value === "1";

  if (isProtectedPath(pathname) && !sessionCookie && !hasDemo) {
    const url = request.nextUrl.clone();
    url.pathname = "/signin";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const response = NextResponse.next();
  if (sessionCookie) {
    // Keep the browser cookie in step with the sliding server-side session.
    response.cookies.set(sessionCookie.name, sessionCookie.value, sessionCookieOptions(new Date(Date.now() + SESSION_TTL_MS)));
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/pet/:path*", "/activity/:path*", "/achievements/:path*", "/readme-widget/:path*", "/settings/:path*"],
};
