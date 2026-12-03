# GitPet

**Live demo:** https://gitpet-omega.vercel.app

**Your code keeps it alive. Your streak helps it grow.**

GitPet is a GitHub-powered virtual pet. Connect your GitHub account and meet **Mochi**, an original pixel-art cat that hatches, grows and evolves with your contribution streak. GitPet reads your contribution calendar through the GitHub GraphQL API, calculates streaks in your own time zone, and turns them into evolution stages, moods and achievements. It also teaches you how that GraphQL works, and gives you a live SVG card for your GitHub profile README.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Quick start (no credentials needed)](#quick-start-no-credentials-needed)
- [Full local setup](#full-local-setup)
- [Environment variables](#environment-variables)
- [GitHub OAuth setup](#github-oauth-setup)
- [Database](#database)
- [How it works](#how-it-works)
- [README widget](#readme-widget)
- [Scheduled refresh](#scheduled-refresh)
- [Testing](#testing)
- [Development commands](#development-commands)
- [Deployment](#deployment)
- [Project structure](#project-structure)

---

## Features

| Area | What you get |
|---|---|
| **Landing page** | Hero with Mochi, a sample contribution calendar, an evolution preview, features, how it works, GraphQL and README previews |
| **GitHub sign-in** | OAuth with **no extra scopes** (read-only public profile), database sessions that last 30 days, and sign out |
| **Dashboard** | Animated pet, stage, mood, evolution and energy, five statistics, a year-long heatmap, recent activity and achievements |
| **My Pet** | A larger room for Mochi; pet, feed and play; mood and personality; evolution history; rename and accessories |
| **Activity** | Annual heatmap (hover, click and keyboard navigation), streak details, monthly summary, daily breakdown and yearly totals |
| **Achievements** | Ten badges, each unlocked from real data, showing the date you first reached it |
| **GraphQL Lab** | Ten lessons that use the **exact queries GitPet runs**, plus a field explorer, example responses, errors and rate limits |
| **README widget** | A safe, script-free SVG at `/api/pet/<login>`, opt-in visibility, privacy toggles and a light/dark theme |
| **Settings** | Account details, pet name, time zone, widget privacy, sign out, and disconnect (deletes your data and revokes the GitHub grant) |
| **Refresh** | Manual refresh, a stale-while-revalidate refresh when you visit, and a protected cron endpoint run by a GitHub Actions schedule |
| **Demo mode** | `/demo` lets anyone explore every page with realistic sample data, with no configuration |

### Evolution stages

| Stage | Required streak |
|---|---:|
| Egg | 0 days |
| Baby | 1–6 days |
| Teen | 7–29 days |
| Adult | 30–59 days |
| Legendary | 60–99 days |
| Mythical | 100+ days |

Thresholds live in [`src/lib/progression/config.js`](src/lib/progression/config.js).

## Screenshots

> Screenshots have not been committed yet. Placeholders:
>
> - `docs/screenshots/landing.png`: landing page
> - `docs/screenshots/dashboard.png`: dashboard
> - `docs/screenshots/pet.png`: My Pet
> - `docs/screenshots/widget.png`: README widget

## Tech stack

- **Next.js 16** (App Router, Cache Components, Proxy) with **React 19**, written in **JavaScript**
- **CSS Modules** plus a design-token stylesheet (`src/app/globals.css`); no CSS framework
- **GitHub OAuth** via [Arctic](https://arcticjs.dev), a small, maintained OAuth 2.0 client, with GitPet's own database sessions
- **PostgreSQL** via **Drizzle ORM** and `pg`; **PGlite** (embedded Postgres) for local development and tests
- **GitHub GraphQL API** (`https://api.github.com/graphql`)
- Hand-made **SVG pixel art** and **CSS animations**, with no animation libraries
- **node:test** for the test suite, so no test framework is needed

Runtime dependencies: `next`, `react`, `react-dom`, `arctic`, `drizzle-orm`, `pg`.
Dev dependencies: `eslint`, `eslint-config-next`, `drizzle-kit`, `@electric-sql/pglite`.

## Quick start (no credentials needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000. Then:

- **Explore the demo:** select **Try the demo**, or visit `/demo`. Every page works with realistic sample data.
- **GraphQL Lab:** `/graphql-lab` is public.

Sign-in and saving data need the configuration below.

## Full local setup

1. **Install:** `npm install` (requires Node.js 20.9 or later).
2. **Create `.env.local`** from the template:
   ```bash
   cp .env.example .env.local
   ```
3. **Generate secrets** and paste them into `.env.local`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"     # TOKEN_ENCRYPTION_KEY
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"  # CRON_SECRET
   ```
4. **Choose a database** (see [Database](#database)). The quickest option is embedded PGlite:
   ```
   DATABASE_URL=pglite:./.pglite
   ```
5. **Create the tables:** `npm run db:migrate`
6. *(Optional)* **Seed a sample user and sign in as them without GitHub:**
   ```bash
   npm run db:seed        # creates @mochi-dev with ~2 years of sample history
   npm run dev:session    # prints a session cookie to paste into your browser
   ```
   PGlite allows one process at a time, so run these before `npm run dev`.
7. **Configure GitHub OAuth** ([below](#github-oauth-setup)) to sign in with your real account.
8. `npm run dev`

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `APP_URL` | yes | Public base URL without a trailing slash (`http://localhost:3000` locally). Used for OAuth callbacks and widget links. An `https://` value enables Secure, `__Host-` cookies. |
| `DATABASE_URL` | for sign-in | `postgresql://user:pass@host:5432/db`, or `pglite:./.pglite` for local development only |
| `GITHUB_CLIENT_ID` | for sign-in | From your GitHub OAuth App. **You must supply it.** |
| `GITHUB_CLIENT_SECRET` | for sign-in | From your GitHub OAuth App. **You must supply it.** It stays on the server and is never sent to the browser. |
| `TOKEN_ENCRYPTION_KEY` | for sign-in | 32 random bytes in base64. Encrypts stored OAuth tokens (AES-256-GCM). Rotating it invalidates stored tokens, so users must sign in again. |
| `CRON_SECRET` | for scheduled refresh | Bearer secret for `/api/cron/refresh` (16+ characters) |
| `DATABASE_SSL` | optional | Set to `require` to enforce verified TLS |
| `DATABASE_POOL_MAX` | optional | Pool size per instance (default 5) |

`.env.example` documents every variable. **Never commit real values.** `.gitignore` excludes all `.env*` files except the example.

## GitHub OAuth setup

1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App** (https://github.com/settings/developers).
2. Fill in:
   - **Application name:** GitPet (or your own)
   - **Homepage URL:** your `APP_URL`, e.g. `http://localhost:3000`
   - **Authorization callback URL:** `APP_URL` + `/api/auth/github/callback`, e.g. `http://localhost:3000/api/auth/github/callback`
3. Create the app, copy the **Client ID**, then **generate a client secret**.
4. Put both in `.env.local` as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, then restart the dev server.

Use a separate OAuth App for each environment (local and production), because each app has a single callback URL.

**Permissions:** GitPet requests **no scopes**. The contribution calendar is readable with a scope-less token, so GitPet can read only public profile information and never your repositories. Private contributions appear as anonymous counts only if you enabled "Private contributions" on your GitHub profile.

## Database

GitPet uses PostgreSQL through Drizzle ORM. The schema is in [`src/lib/database/schema.js`](src/lib/database/schema.js); SQL migrations are in [`drizzle/`](drizzle).

| Table | Purpose |
|---|---|
| `users` | GitHub id, login, name, avatar URL and profile URL |
| `oauth_accounts` | **Encrypted** access token, granted scopes and token status |
| `sessions` | SHA-256 hash of each session token, plus expiry |
| `user_preferences` | Time zone and widget privacy settings |
| `pets` | Name, accessory, highest stage reached, XP, mood, affection and last milestone |
| `pet_evolutions` | The date each stage was first reached |
| `contribution_snapshots` | Contribution days for each user and year (compact JSON; zero days omitted) |
| `sync_states` | Cached statistics, last sync, last error, failure count and next scheduled sync |
| `achievements` | Unlocked badges with their unlock dates |
| `activity_events` | The recent-activity feed |

All user-owned tables cascade on user deletion.

**Options:**

- **Local PostgreSQL:** `createdb gitpet` and `DATABASE_URL=postgresql://localhost:5432/gitpet`
- **Docker:** `docker run -d --name gitpet-db -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=gitpet -p 5432:5432 postgres:16`, then `DATABASE_URL=postgresql://postgres:dev@localhost:5432/gitpet`
- **Embedded PGlite (development only):** `DATABASE_URL=pglite:./.pglite`. No installation is needed, and it migrates itself on startup.

**Commands:**

```bash
npm run db:migrate    # apply migrations in ./drizzle
npm run db:generate   # after editing schema.js: generate a new migration
npm run db:seed       # development seed (refuses NODE_ENV=production)
```

## How it works

### GraphQL API

GitPet sends two documents to `https://api.github.com/graphql`. Both are defined in [`src/lib/github/queries.js`](src/lib/github/queries.js), and the GraphQL Lab displays these same constants.

1. **`ViewerProfile`** returns the login, name, avatar, profile URL, `contributionsCollection.contributionYears` and the current `rateLimit`.
2. **`ContributionCalendar($from: DateTime!, $to: DateTime!)`** returns `contributionsCollection(from:, to:)` and its `contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount } } }`, plus restricted-contribution flags and `rateLimit`.

GitHub caps each `contributionsCollection` window at one year, so GitPet fetches one year at a time to build complete history and an accurate longest streak. A year's snapshot is treated as final once it was fetched after the year ended; later syncs refetch only the current year and any year that isn't final yet. Dynamic values travel as GraphQL **variables**; queries are never assembled with string interpolation.

The client ([`src/lib/github/client.js`](src/lib/github/client.js)):

- maps HTTP 401 and 403 to `GitHubAuthError`, which marks the token invalid and prompts the user to reconnect
- maps 429, 403 with a zero remaining quota, and `RATE_LIMITED` errors to `GitHubRateLimitError`, which carries the reset time
- maps GraphQL `errors` and malformed bodies to `GitHubResponseError`, so a partial calendar is never stored
- reports network failures without echoing the token
- applies a 15-second timeout

Every response is validated before use ([`contributions.js`](src/lib/github/contributions.js)).

### Streak engine

[`src/lib/streaks/engine.js`](src/lib/streaks/engine.js) is pure, framework-free and unit-tested.

- It works with **calendar dates** (`YYYY-MM-DD`) converted to day numbers using `Date.UTC`, so leap years, month and year boundaries, and daylight-saving changes are handled correctly.
- **Today** is computed in the user's chosen time zone. Future dates are ignored, and duplicate dates count once (the highest count wins).
- An **active day** has one or more contributions. A contribution can be a commit, pull request, review, issue and more, not only a commit.
- **Current streak:** if today has no contributions yet, a streak that ended yesterday is still current (`streakAtRisk: true`) until today ends.
- It also reports the longest streak (with its dates), total contributions, active days, and contributions this week (weeks start on Sunday), this month and this year, plus the dates on which each milestone was reached.

### Pet progression

[`src/lib/progression/engine.js`](src/lib/progression/engine.js) applies the rules configured in [`config.js`](src/lib/progression/config.js).

- **Stage** is the higher of the persisted stage and the stage earned by the longest streak. It **never goes down**.
- **Evolution progress** compares the *current* streak with the next threshold.
- **XP and level** are derived from the full history (10 XP per active day, plus 2 XP per contribution up to 10 contributions a day), so re-syncing can't double-count.
- **Energy** decays gently while you're away but never drops below 30%. Mochi never dies.
- **Mood**, in priority order:
  - *celebrating*: a milestone in the last 24 hours
  - *sleepy*: it's night where you are and you haven't contributed today
  - *excited*: 5 or more contributions today, or an active day on a streak of 7+ days
  - *happy*: your streak is alive
  - *resting*: otherwise
- **Events** (contribution detected, streak increased, evolved, achievement unlocked, mood changed) are produced by comparing the previous and new state during each sync.
- **Interactions** (pet, feed, play) only raise affection and play an animation. They never change statistics.

### Mochi's artwork

[`src/lib/pet/sprites.js`](src/lib/pet/sprites.js) describes each stage as simple shapes on a 32×32 grid. A tiny rasterizer turns them into pixels, adds outlines and merges them into SVG rectangles. The same sprite drives both the animated React component ([`Mochi.js`](src/components/pet/Mochi.js) with CSS animations for idle, blink, sleeping, happy, celebrating, feeding, playing, hatching and evolving, respecting `prefers-reduced-motion`) and the static README widget.

## README widget

The endpoint is `GET /api/pet/<github-login>`. It also accepts `.svg` and `?theme=dark`.

```markdown
[![Mochi the GitPet](https://YOUR-GITPET-DOMAIN/api/pet/YOUR_USERNAME)](https://YOUR-GITPET-DOMAIN)
```

- **Opt-in:** widgets are private until you enable **Public widget** in Settings. Private pets and unknown users get the same neutral "This GitPet is hiding" card, so the endpoint doesn't reveal which accounts exist. Owners can preview their own private widget on the README Widget page.
- **Privacy controls:** you choose whether the streak and total contributions are shown. Totals are hidden by default.
- **Safety:** the SVG contains no scripts, `foreignObject`, links or external resources. All user text is XML-escaped, and numbers, colours and themes come from whitelists. Usernames are validated against GitHub's rules. The response sends `Content-Security-Policy: default-src 'none'` and `nosniff`.
- **No tokens and no GitHub calls:** the widget is built only from cached snapshots in the database.
- **Caching:** responses send `Cache-Control: public, max-age=1800, stale-while-revalidate=86400`. GitHub proxies README images through its image cache (camo) and may keep a version for longer. Updates typically appear within hours, not instantly.
- **Animation:** Mochi gently bobs using CSS inside the SVG. GitHub displays SVGs as images, where CSS animations generally play, but nothing depends on them; the card reads fine as a still image.

## Scheduled refresh

Next.js doesn't run background jobs on its own. GitPet refreshes data in three ways:

1. **Manual:** the **Refresh** button. It's rate-limited (60-second cooldown, at most 6 per 10 minutes).
2. **On visit:** when a signed-in user's data is more than 30 minutes old, a sync runs after the response is sent (using `after()`).
3. **Scheduled:** `POST /api/cron/refresh` with `Authorization: Bearer $CRON_SECRET`. Each call syncs up to 25 users whose `next_sync_after` time has passed (every 3 hours when healthy). Failures back off exponentially (15 minutes, doubling, up to 24 hours) and respect GitHub's rate-limit reset time. Revoked tokens are skipped until the user signs in again.

Run the endpoint from **any** scheduler:

- **GitHub Actions:** [`.github/workflows/refresh-pets.yml`](.github/workflows/refresh-pets.yml) runs hourly. Add the repository secrets `GITPET_URL` and `GITPET_CRON_SECRET`.
- **Vercel Cron, Render Cron Jobs, Railway, or a system crontab:** call the same endpoint with the bearer header.

Example:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://YOUR-GITPET-DOMAIN/api/cron/refresh
```

## Testing

```bash
npm test         # unit + integration tests (node:test; PGlite in-memory Postgres)
npm run lint     # ESLint
npm run build    # production build
npm run smoke    # HTTP smoke test against a running server (BASE_URL=…, optional SESSION_TOKEN=…)
```

| Suite | Covers |
|---|---|
| `tests/streaks.test.js` | First contribution, consecutive and missing days, current and longest streaks, today's incomplete activity, month and year transitions, leap years, time-zone boundaries, future dates and de-duplication |
| `tests/progression.test.js` | Evolution thresholds, progress, mood rules, missed-day behaviour, a stage that's never lowered, achievements, XP and events |
| `tests/github.test.js` | Successful, invalid and partial responses; auth errors; rate limits; network errors; empty or missing calendars; private contributions |
| `tests/widget.test.js` | Valid script-free SVG, stage, streak, privacy toggles, escaping of hostile input, themes and every stage |
| `tests/database.test.js` | Token encryption, sessions (hashing, expiry, sliding refresh), cascade deletion, **user data isolation**, widget privacy, full sync, backoff and token mismatch |
| `tests/app.test.js` | Route protection (proxy), open-redirect protection, input validation, rate limiting, heatmap data and navigation config |

For the smoke test with a signed-in user: start the server with a PGlite `DATABASE_URL`, run `npm run db:seed` and `npm run dev:session -- --raw` first, then run `SESSION_TOKEN=<token> BASE_URL=http://localhost:3000 npm run smoke`.

## Development commands

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Production build and serve |
| `npm run lint` | ESLint |
| `npm test` | Run all tests |
| `npm run db:generate` | Generate a migration from schema changes |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Seed the `@mochi-dev` sample user (development only) |
| `npm run dev:session` | Print a session cookie for `@mochi-dev` (development only) |
| `npm run smoke` | HTTP smoke test against `BASE_URL` |

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the deployment checklist and [docs/SECURITY.md](docs/SECURITY.md) for the security model.

In short, you need:

- a Node.js host for Next.js
- managed PostgreSQL (run `npm run db:migrate` on deploy)
- a production OAuth App whose callback is `https://your-domain/api/auth/github/callback`
- the environment variables from the table above
- a scheduler calling `/api/cron/refresh`

## Project structure

```
src/
├── app/
│   ├── page.js                  Landing page
│   ├── signin/                  Sign-in page with configuration status
│   ├── demo/route.js            Enters demo mode
│   ├── (app)/                   Signed-in area (shared sidebar layout)
│   │   ├── dashboard/  pet/  activity/  achievements/
│   │   ├── graphql-lab/         Public, static lessons
│   │   ├── readme-widget/  settings/
│   ├── actions/                 Server Actions (auth, pet, sync, settings)
│   └── api/
│       ├── auth/github/         OAuth start + callback
│       ├── pet/[username]/      README widget SVG
│       └── cron/refresh/        Protected scheduled refresh
├── components/                  layout/ pet/ dashboard/ activity/ achievements/ graphql/ settings/ ui/
├── lib/
│   ├── github/                  GraphQL queries, client, parsing, errors
│   ├── streaks/                 Streak engine (pure)
│   ├── progression/             Rules config, progression engine, event text
│   ├── pet/                     Sprite rasterizer, icons, mood→animation mapping
│   ├── database/                Drizzle schema, connection, repositories
│   ├── auth/                    Sessions, cookies, OAuth client, token encryption
│   ├── sync/                    Sync orchestration
│   ├── widget/                  SVG renderer + public data loader
│   ├── activity/  graphql/  demo/  security/  validation/  utils/  config/
│   └── viewer.js                Per-request view model (the Data Access Layer entry point)
└── proxy.js                     Optimistic auth redirect + sliding cookie
drizzle/                         SQL migrations
scripts/                         migrate, seed, dev-session, smoke-test
tests/                           node:test suites
docs/                            SECURITY.md, DEPLOYMENT.md
```

UI components contain no GraphQL or database logic. The streak and progression engines are pure modules. Database access goes through `lib/database/repositories.js`, where every query is scoped by `userId`. Tokens are handled only in server modules marked `server-only`.
