// End-to-end smoke test against a running GitPet server.
//
//   BASE_URL=http://localhost:3000 npm run smoke
//   SESSION_TOKEN=$(npm run -s dev:session -- --raw) BASE_URL=… npm run smoke   # + signed-in checks
//
// Uses only fetch; no browser required.

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const SESSION = process.env.SESSION_TOKEN || "";
const results = [];

async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✔ ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`  ✖ ${name}\n      ${error.message}`);
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

const get = (path, { cookie, headers = {} } = {}) =>
  fetch(`${BASE}${path}`, { redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...headers } });

console.log(`Smoke testing ${BASE}`);

await check("landing page renders with CTA and security headers", async () => {
  const res = await get("/");
  expect(res.status === 200, `status ${res.status}`);
  const html = await res.text();
  expect(html.includes("Connect GitHub"), "missing Connect GitHub CTA");
  expect(html.includes("Your code keeps it alive"), "missing tagline");
  expect(res.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"), "missing CSP");
  expect(res.headers.get("x-frame-options") === "DENY", "missing X-Frame-Options");
  expect(res.headers.get("x-content-type-options") === "nosniff", "missing nosniff");
  expect(!res.headers.get("x-powered-by"), "x-powered-by should be hidden");
});

await check("protected pages redirect signed-out visitors to /signin", async () => {
  for (const path of ["/dashboard", "/pet", "/activity", "/achievements", "/settings", "/readme-widget"]) {
    const res = await get(path);
    expect(res.status === 307, `${path}: status ${res.status}`);
    expect(res.headers.get("location")?.includes(`/signin?next=${encodeURIComponent(path)}`), `${path}: bad location`);
  }
});

await check("GraphQL Lab is public and shows the real query", async () => {
  const res = await get("/graphql-lab");
  expect(res.status === 200, `status ${res.status}`);
  const html = await res.text();
  expect(html.includes("ContributionCalendar") && html.includes("contributionDays"), "query not shown");
});

await check("sign-in page explains configuration status", async () => {
  const res = await get("/signin?error=state_mismatch");
  expect(res.status === 200, `status ${res.status}`);
  expect((await res.text()).includes("expired or was tampered"), "error message missing");
});

await check("OAuth start redirects (to GitHub, or to setup notice when unconfigured)", async () => {
  const res = await get("/api/auth/github");
  expect(res.status === 307, `status ${res.status}`);
  const location = res.headers.get("location") ?? "";
  expect(location.startsWith("https://github.com/login/oauth/authorize") || location.includes("/signin?error=not_configured"), location);
  if (location.startsWith("https://github.com")) {
    expect(/gitpet_oauth_state=/.test(res.headers.get("set-cookie") ?? ""), "state cookie not set");
  }
});

await check("OAuth callback rejects a missing/mismatched state", async () => {
  const res = await get("/api/auth/github/callback?code=abc&state=forged");
  expect(res.status === 307, `status ${res.status}`);
  const location = res.headers.get("location") ?? "";
  expect(location.includes("error=state_mismatch") || location.includes("error=not_configured"), location);
});

await check("demo widget returns a safe SVG with caching headers", async () => {
  const res = await get("/api/pet/_demo");
  expect(res.status === 200, `status ${res.status}`);
  expect(res.headers.get("content-type")?.startsWith("image/svg+xml"), "wrong content type");
  expect(res.headers.get("cache-control")?.includes("max-age"), "missing cache-control");
  expect(res.headers.get("content-security-policy")?.includes("default-src 'none'"), "missing SVG CSP");
  const svg = await res.text();
  expect(svg.startsWith("<svg") && !/<script/i.test(svg), "unsafe or invalid svg");
});

await check("widget hides unknown users and rejects invalid usernames identically", async () => {
  for (const name of ["definitely-not-a-gitpet-user-123", "bad--name", "%3Cscript%3E"]) {
    const res = await get(`/api/pet/${name}`);
    expect(res.status === 200, `${name}: status ${res.status}`);
    expect((await res.text()).includes("This GitPet is hiding"), `${name}: expected neutral card`);
  }
});

await check("cron endpoint requires the bearer secret", async () => {
  const res = await get("/api/cron/refresh");
  expect(res.status === 401, `status ${res.status}`);
  const wrong = await get("/api/cron/refresh", { headers: { authorization: "Bearer wrong-secret-value-123" } });
  expect(wrong.status === 401, `wrong secret: status ${wrong.status}`);
});

await check("demo mode sets a cookie and unlocks the dashboard with sample data", async () => {
  const res = await get("/demo");
  expect(res.status === 307, `status ${res.status}`);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];
  expect(cookie === "gitpet_demo=1", `cookie: ${cookie}`);
  for (const path of ["/dashboard", "/pet", "/activity", "/achievements", "/settings", "/readme-widget"]) {
    const page = await get(path, { cookie });
    expect(page.status === 200, `${path}: status ${page.status}`);
    const html = await page.text();
    expect(html.includes("Demo mode") || html.includes("demo"), `${path}: demo banner missing`);
  }
});

if (SESSION) {
  const cookie = `gitpet_session=${SESSION}`;
  await check("signed-in dashboard renders the user's own data", async () => {
    const res = await get("/dashboard", { cookie });
    expect(res.status === 200, `status ${res.status}`);
    const html = await res.text();
    expect(html.includes("@mochi-dev"), "user badge missing");
    expect(html.includes("day streak"), "pet card missing");
    expect(!/gho_|access_token|accessTokenEncrypted/i.test(html), "token material leaked into HTML");
  });
  await check("signed-in pages render", async () => {
    for (const path of ["/pet", "/activity", "/achievements", "/settings", "/readme-widget"]) {
      const res = await get(path, { cookie });
      expect(res.status === 200, `${path}: status ${res.status}`);
    }
  });
  await check("seeded public widget renders the pet", async () => {
    const res = await get("/api/pet/mochi-dev");
    const svg = await res.text();
    expect(res.status === 200 && svg.includes("Level"), "widget did not render pet");
  });
  await check("a forged session cookie is treated as signed out", async () => {
    const res = await get("/dashboard", { cookie: "gitpet_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" });
    // The proxy lets the cookie through; the data layer rejects it and redirects.
    const html = res.status === 200 ? await res.text() : "";
    expect(res.status === 307 || html.includes("/signin"), `status ${res.status}`);
    expect(!html.includes("@mochi-dev"), "forged cookie exposed user data");
  });
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
