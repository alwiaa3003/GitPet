// Cookie names and options shared by route handlers, server actions and the
// proxy. No framework imports here so the proxy stays lightweight.

const secure = () => (process.env.APP_URL || "").startsWith("https://");

// The __Host- prefix requires Secure, Path=/ and no Domain — browsers then
// refuse cookies set by subdomains or over plain HTTP.
export const SESSION_COOKIE = secure() ? "__Host-gitpet_session" : "gitpet_session";
export const SESSION_COOKIE_NAMES = ["__Host-gitpet_session", "gitpet_session"];
export const OAUTH_STATE_COOKIE = "gitpet_oauth_state";
export const OAUTH_NEXT_COOKIE = "gitpet_oauth_next";
export const DEMO_COOKIE = "gitpet_demo";

export function sessionCookieOptions(expiresAt) {
  return {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  };
}

export function shortLivedCookieOptions(maxAgeSeconds = 600) {
  return { httpOnly: true, secure: secure(), sameSite: "lax", path: "/", maxAge: maxAgeSeconds };
}

/** Only allow same-site relative redirect targets (blocks open redirects). */
export function safeNextPath(value, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.length > 200 || /[\r\n]/.test(value)) return fallback;
  return value;
}
