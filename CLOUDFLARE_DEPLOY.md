# Cloudflare Workers Deployment Guide

`apps/web` compiles to static HTML/JS/CSS (`apps/web/dist`) paired with an Edge Worker (`apps/web/worker.ts`) routed only for `/api/*` via `run_worker_first`. Static pages incur zero Worker invocations while `/api/health`, `/api/region`, and `/api/ai-takeoff` run at the edge.

## 1. Provisioned Cloudflare Resources (`antilopa1144.workers.dev`)

- **Worker script target:** `ortharis-web` (`https://ortharis-web.antilopa1144.workers.dev`)
- **AI Gateway:** `ortharis-ai-gateway` (300s cache TTL, logs enabled, 60 req/min sliding rate limit, auth enabled)
- **Turnstile Widget:** `Ortharis Web` (managed mode, sitekey configured in `apps/web/wrangler.jsonc`)

## 2. Local Cloudflare Runtime Preview (`workerd`)

```bash
pnpm preview:cf
```

This builds `@kerfkit/core` and `@kerfkit/web` and starts `wrangler dev --port 8788` against the real `workerd` runtime:
- `GET /api/health` returns edge runtime status, `aiGatewayId`, and secret configuration flags.
- `GET /api/region?country=GB` returns mapped `marketStandard`, `unitSystem`, and `locale` (production reads `request.cf.country`).
- `POST /api/ai-takeoff` returns `503` until `AI_API_KEY` (and optional `CF_AIG_TOKEN` / `TURNSTILE_SECRET_KEY`) secrets are bound.

## 3. Automated GitHub Actions Deploys

Every push to `main` (or manual `workflow_dispatch`) runs tests, typecheck, build, and `.github/workflows/deploy-cloudflare.yml` using `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`140628216d6b88c1a2fd7a9db3d55825`).

## 4. Custom Domain Setup (`ortharis.com`)

1. Register `ortharis.com` in Cloudflare Dashboard -> **Domain Registration -> Register Domains** (or transfer/point NS from Porkbun / Namecheap).
2. Open **Workers & Pages** -> `ortharis-web` -> **Settings** -> **Domains & Routes** -> **Add Custom Domain** (`ortharis.com` and `www.ortharis.com`).

## 5. Optional AI Takeoff & Turnstile Secrets

See `apps/web/.dev.vars.example`. Bind production secrets with:

```bash
pnpm --filter @kerfkit/web exec wrangler secret put AI_API_KEY
pnpm --filter @kerfkit/web exec wrangler secret put CF_AIG_TOKEN
pnpm --filter @kerfkit/web exec wrangler secret put TURNSTILE_SECRET_KEY
```
