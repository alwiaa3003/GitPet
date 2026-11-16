# Deploying GitPet

GitPet is a standard Next.js 16 app plus PostgreSQL. It doesn't depend on any particular host. Nothing in this repository deploys automatically.

## Checklist

1. **PostgreSQL:** provision a managed database (for example Neon, Supabase, RDS, Render, Railway or Fly). Set `DATABASE_URL`, and set `DATABASE_SSL=require` if your provider supports verified TLS.
2. **Migrations:** run `npm run db:migrate` with the production `DATABASE_URL`, either as a release or pre-deploy step or once manually.
3. **GitHub OAuth App:** create a separate production OAuth App:
   - **Homepage:** `https://your-domain`
   - **Callback:** `https://your-domain/api/auth/github/callback`
4. **Environment variables:** set `APP_URL=https://your-domain`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` (a new value, not your development key) and `CRON_SECRET`.
5. **Build and run:** `npm ci && npm run build && npm start`. Any Node.js 20.9+ host works, as does any platform with Next.js support.
6. **Scheduler:** call `POST /api/cron/refresh` with `Authorization: Bearer $CRON_SECRET` hourly, or as often as you like:
   - **GitHub Actions:** the `.github/workflows/refresh-pets.yml` workflow, with the secrets `GITPET_URL` and `GITPET_CRON_SECRET`
   - **Vercel Cron:** add a cron entry in `vercel.json`. Vercel Cron sends `GET` requests with `Authorization: Bearer $CRON_SECRET` when `CRON_SECRET` is set, and the endpoint accepts both `GET` and `POST`.
   - **Render, Railway or a system crontab:** use a `curl` job.
7. **Verify:** run `BASE_URL=https://your-domain npm run smoke`.

## Provider notes and limitations

- **Serverless timeouts:** the cron handler stops starting new syncs after about 50 seconds and processes at most 25 users per call. Users who don't fit are picked up by the next run. On platforms with shorter limits, call it more often.
- **Serverless database connections:** use your provider's pooled connection string (for example PgBouncer or Neon's pooler) and keep `DATABASE_POOL_MAX` small.
- **`after()`:** on-visit refreshes run after the response is sent. On serverless platforms this depends on support for `waitUntil` (Vercel and most Next.js adapters provide it). Where it isn't available, the scheduled refresh still keeps data current.
- **Rate limits** are kept in memory per instance (see SECURITY.md).
- **PGlite** is for local development and tests only. Never use a `pglite:` URL in production.
- **README images** are cached by GitHub's camo proxy, independently of GitPet's `Cache-Control` header.
- **The Cache Components in-memory cache** is per instance. GitPet only caches the landing page's sample calendar this way. All user data is read per request.
