# GitPet security model

## Authentication

- **OAuth flow:** GitHub OAuth 2.0 via Arctic. A random `state` value is stored in a short-lived (10-minute) HttpOnly cookie and compared in constant time on the callback, which protects the flow from CSRF. The `next` redirect target accepts same-site relative paths only, which blocks open redirects.
- **Scopes:** none. GitPet can read only public profile data and the contribution calendar.
- **Sessions:** a random 256-bit token sits in an HttpOnly, `SameSite=Lax` cookie, which is also `Secure` with the `__Host-` prefix when `APP_URL` uses https. The database stores only the token's SHA-256 hash. Sessions last 30 days and slide forward while in use. Signing out deletes the session row.
- **Account linking:** each sync checks that the token still belongs to the linked GitHub account id.

## Token handling

- OAuth access tokens are encrypted with **AES-256-GCM** (`TOKEN_ENCRYPTION_KEY`, a fresh IV per value, with an authentication tag) before storage.
- Tokens are decrypted only inside the sync code, immediately before calling GitHub, in modules marked `server-only`.
- Tokens never appear in props, API responses, SVG output, URLs or logs. Log lines record only error class names.
- Disconnecting an account revokes the OAuth grant on GitHub (best effort) and deletes all of the user's data (via cascading deletes).

## Authorization and data isolation

- The proxy redirects visitors without a session cookie (an optimistic check). The **authoritative** check happens in the Data Access Layer (`lib/auth/session.js` → `lib/viewer.js`) on every page, and again inside every Server Action.
- Every repository query on user-owned data is scoped by the session's `userId`. Actions never accept user or record ids from the client.
- Demo mode is a cookie flag that reveals only generated sample data. Its actions are read-only.

## Input and output

- Validation lives in `lib/validation`. It covers GitHub logins (GitHub's rules), pet names (Unicode letters, numbers and limited punctuation, at most 24 characters), time zones (checked with `Intl`), accessories and interactions (whitelists), and booleans.
- **CSRF:** Server Actions are POST-only, and Next.js compares the `Origin` and `Host` headers. All cookies use `SameSite=Lax`. Every state-changing operation is a Server Action or a POST-only endpoint protected by a bearer token.
- **Widget SVG:** all text is XML-escaped and the output contains no scripts, `foreignObject`, event handlers or external references. The response sends `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` and `nosniff`. Unknown and private users get an identical response.
- **GraphQL:** queries are constants and values travel as variables. The GraphQL Lab never executes user-provided queries.

## Headers

`next.config.mjs` sets these on every page:

- a Content Security Policy (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, avatars from `avatars.githubusercontent.com`)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- a restrictive `Permissions-Policy`
- HSTS in production

`X-Powered-By` is disabled. Scripts are allowed `'unsafe-inline'` because Next.js injects inline bootstrap scripts; switching to nonces would force every page to render dynamically.

## Rate limiting

`lib/security/rate-limit.js` uses fixed windows in memory:

| Area | Limit |
|---|---|
| Widget | 120 per minute per IP |
| Auth | 20 per minute per IP |
| Manual refresh | 6 per 10 minutes per user (plus a 60-second sync cooldown) |
| Pet interactions | 40 per minute per user |
| Cron | 10 per minute per IP |

**Limitation:** the counters are kept per server instance. On serverless or multi-instance hosts, replace `createRateLimiter` with a shared store (Redis, or a Postgres table) for global limits. The client IP is read from `x-forwarded-for`, so make sure your host or proxy sets that header and can't be bypassed.

## Cron endpoint

`/api/cron/refresh` requires `Authorization: Bearer $CRON_SECRET` (compared in constant time, with a 16-character minimum). Each call processes a bounded batch within a time budget.

## Operational notes

- Rotating `TOKEN_ENCRYPTION_KEY` makes stored tokens unreadable. Affected users simply sign in again.
- Keep `GITHUB_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET` and `DATABASE_URL` in your host's secret store.
- The seed and dev-session scripts refuse to run when `NODE_ENV=production`.
