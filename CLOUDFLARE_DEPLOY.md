# Cloudflare Workers Deployment Guide

`apps/web` compiles to static HTML/JS/CSS (`apps/web/dist`) paired with an Edge Worker (`apps/web/worker.ts`) routed only for `/api/*` via `run_worker_first`. Static pages incur zero Worker invocations while `/api/health`, `/api/region`, and `/api/ai-takeoff` run at the edge.

## 1. Provisioned Cloudflare Resources (`antilopa1144.workers.dev`)

- **Worker script target:** `kerfkit-web` (`https://kerfkit-web.antilopa1144.workers.dev`)
- **AI Gateway:** `kerfkit-ai-gateway` (300s cache TTL, logs enabled, 60 req/min sliding rate limit, auth enabled)
- **Turnstile Widget:** `KerfKit Web` (managed mode, sitekey configured in `apps/web/wrangler.jsonc`)

## 2. Local Cloudflare Runtime Preview (`workerd`)

```bash
pnpm preview:cf
```

This builds `@kerfkit/core` and `@kerfkit/web` and starts `wrangler dev --port 8788` against the real `workerd` runtime:
- `GET /api/health` returns edge runtime status, `aiGatewayId`, and secret configuration flags.
- `GET /api/region?country=GB` returns mapped `marketStandard`, `unitSystem`, and `locale` (production reads `request.cf.country`).
- `POST /api/ai-takeoff` returns `503` until `AI_API_KEY` (and optional `CF_AIG_TOKEN` / `TURNSTILE_SECRET_KEY`) secrets are bound.

## 3. First Deploy to `kerfkit-web.antilopa1144.workers.dev`

Authenticate Wrangler once (required locally to upload the 123-file static asset bundle from `apps/web/dist`):

```bash
pnpm --filter @kerfkit/web exec wrangler login
```

Deploy production Worker + static assets:

```bash
pnpm deploy:cf
```

Need a quick temporary URL without logging in? Run inside `apps/web`:

```bash
pnpm exec wrangler deploy --temporary
```

## 4. Custom Domain Setup

1. Open Cloudflare Dashboard -> **Workers & Pages** -> `kerfkit-web` -> **Settings** -> **Domains & Routes**.
2. Click **Add** -> **Custom Domain** and enter your domain (e.g. `example.com` and `www.example.com`).
3. Update `packages/core/src/site-config.ts` with your final domain name and brand before rebuilding, and add the domain to the `KerfKit Web` Turnstile widget in Cloudflare Dashboard.

## 5. Automated GitHub Actions Deploys

Add two repository secrets in GitHub (**Settings -> Secrets and variables -> Actions**):
- `CLOUDFLARE_API_TOKEN` (API Token created from the **Edit Cloudflare Workers** template)
- `CLOUDFLARE_ACCOUNT_ID` (`140628216d6b88c1a2fd7a9db3d55825`)

Every push to `main` (or manual `workflow_dispatch`) runs tests, typecheck, build, and `.github/workflows/deploy-cloudflare.yml`.

## 6. Binding AI Takeoff & Turnstile Secrets

See `apps/web/.dev.vars.example`. Bind production secrets with:

```bash
pnpm --filter @kerfkit/web exec wrangler secret put AI_API_KEY
pnpm --filter @kerfkit/web exec wrangler secret put CF_AIG_TOKEN
pnpm --filter @kerfkit/web exec wrangler secret put TURNSTILE_SECRET_KEY
```
