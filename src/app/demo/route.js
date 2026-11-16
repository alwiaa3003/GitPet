import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_COOKIE, shortLivedCookieOptions } from "@/lib/auth/cookies";
import { getAppUrl } from "@/lib/config/env";

// Enters demo mode: a cookie flag that shows sample data instead of an
// account. It grants no access to any real user's data.
export async function GET() {
  const store = await cookies();
  store.set(DEMO_COOKIE, "1", shortLivedCookieOptions(60 * 60 * 24));
  return NextResponse.redirect(new URL("/dashboard", getAppUrl()));
}
