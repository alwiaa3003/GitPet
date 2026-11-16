// Application-level checks: route protection, redirect safety, validation,
// rate limiting, heatmap data and navigation config.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { buildHeatmap, intensityThresholds, levelFor } from "../src/lib/activity/calendar.js";
import { safeNextPath } from "../src/lib/auth/cookies.js";
import { APP_NAV, isProtectedPath } from "../src/components/layout/navigation.js";
import { createRateLimiter } from "../src/lib/security/rate-limit.js";
import { validateGitHubLogin, validatePetName, validateTimeZone, validateAccessory, validateInteraction } from "../src/lib/validation/index.js";
import { proxy } from "../src/proxy.js";

describe("protected pages (proxy)", () => {
  const request = (path, cookie) =>
    new NextRequest(`http://localhost:3000${path}`, { headers: cookie ? { cookie } : {} });

  it("redirects signed-out visitors to sign-in, preserving the destination", () => {
    const res = proxy(request("/dashboard?tab=1"));
    assert.equal(res.status, 307);
    const location = new URL(res.headers.get("location"));
    assert.equal(location.pathname, "/signin");
    assert.equal(location.searchParams.get("next"), "/dashboard?tab=1");
  });

  for (const path of ["/pet", "/activity", "/achievements", "/settings", "/readme-widget"]) {
    it(`protects ${path}`, () => {
      assert.equal(proxy(request(path)).status, 307);
    });
  }

  it("lets requests with a session cookie through and refreshes its expiry", () => {
    const res = proxy(request("/dashboard", "gitpet_session=abc"));
    assert.equal(res.headers.get("location"), null);
    assert.match(res.headers.get("set-cookie") ?? "", /gitpet_session=abc/);
    assert.match(res.headers.get("set-cookie") ?? "", /HttpOnly/i);
  });

  it("lets demo visitors through", () => {
    assert.equal(proxy(request("/dashboard", "gitpet_demo=1")).headers.get("location"), null);
  });

  it("knows which paths are public", () => {
    assert.equal(isProtectedPath("/"), false);
    assert.equal(isProtectedPath("/graphql-lab"), false);
    assert.equal(isProtectedPath("/petting-zoo"), false);
    assert.equal(isProtectedPath("/pet/history"), true);
  });
});

describe("responsive navigation config", () => {
  it("has one entry per app section with unique routes", () => {
    const hrefs = APP_NAV.map((n) => n.href);
    assert.equal(new Set(hrefs).size, hrefs.length);
    for (const href of ["/dashboard", "/pet", "/activity", "/achievements", "/graphql-lab", "/readme-widget", "/settings"]) {
      assert.ok(hrefs.includes(href), `${href} is in the navigation`);
    }
  });
});

describe("redirect safety", () => {
  it("allows only same-site relative paths", () => {
    assert.equal(safeNextPath("/activity"), "/activity");
    assert.equal(safeNextPath("//evil.example"), "/dashboard");
    assert.equal(safeNextPath("https://evil.example"), "/dashboard");
    assert.equal(safeNextPath("/\\evil.example"), "/dashboard");
    assert.equal(safeNextPath("/ok\r\nSet-Cookie: x"), "/dashboard");
    assert.equal(safeNextPath(undefined), "/dashboard");
  });
});

describe("input validation", () => {
  it("validates GitHub logins", () => {
    assert.equal(validateGitHubLogin("octo-dev").ok, true);
    assert.equal(validateGitHubLogin("a").ok, true);
    for (const bad of ["-start", "end-", "dou--ble", "has space", "<script>", "a".repeat(40), "_demo", "../etc"]) {
      assert.equal(validateGitHubLogin(bad).ok, false, bad);
    }
  });

  it("validates and normalises pet names", () => {
    assert.deepEqual(validatePetName("  Sir   Pounce  "), { ok: true, value: "Sir Pounce" });
    assert.equal(validatePetName("Mochi-2.0!").ok, true);
    assert.equal(validatePetName("モチ").ok, true, "non-Latin scripts are allowed");
    assert.equal(validatePetName("").ok, false);
    assert.equal(validatePetName("<b>").ok, false);
    assert.equal(validatePetName("x".repeat(25)).ok, false);
    assert.equal(validatePetName(42).ok, false);
  });

  it("validates time zones, accessories and interactions", () => {
    assert.equal(validateTimeZone("Europe/London").ok, true);
    assert.equal(validateTimeZone("Mars/Olympus").ok, false);
    assert.equal(validateAccessory("scarf").ok, true);
    assert.equal(validateAccessory("crown").ok, false);
    assert.equal(validateInteraction("feed").ok, true);
    assert.equal(validateInteraction("delete").ok, false);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit per window, then blocks until reset", () => {
    const check = createRateLimiter({ limit: 2, windowMs: 1000 });
    assert.equal(check("ip", 0).allowed, true);
    assert.equal(check("ip", 10).allowed, true);
    const blocked = check("ip", 20);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSeconds, 1);
    assert.equal(check("other", 20).allowed, true, "keys are independent");
    assert.equal(check("ip", 1001).allowed, true, "window resets");
  });
});

describe("heatmap data", () => {
  it("covers 53 weeks starting on a Sunday and ending today", () => {
    const heatmap = buildHeatmap([{ date: "2024-06-15", count: 3 }], "2024-06-15");
    assert.equal(heatmap.startDate, "2023-06-11");
    assert.equal(new Date(`${heatmap.startDate}T00:00:00Z`).getUTCDay(), 0);
    assert.equal(heatmap.counts.at(-1), 3);
    assert.equal(heatmap.weeks, 53);
    assert.ok(heatmap.months.length >= 11);
  });

  it("assigns quartile-based intensity levels", () => {
    const t = intensityThresholds([0, 1, 2, 3, 4, 20]);
    assert.equal(levelFor(0, t), 0);
    assert.equal(levelFor(1, t), 1);
    assert.equal(levelFor(20, t), 4);
  });
});
