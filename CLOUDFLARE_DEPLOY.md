# Cloudflare Workers Deployment Guide

`apps/web` compiles to static HTML/JS/CSS (`apps/web/dist`) paired with an Edge Worker (`apps/web/worker.ts`) routed only for `/api/*` via `run_worker_first`. Static pages incur zero Worker invocations while `/api/health`, `/api/region`, and `/api/ai-takeoff` run at the edge.

## 1. Provisioned Cloudflare Resources

- **Production Domain:** `https://rookberry.com` (with 301 edge redirect from `www.rookberry.com` -> `https://rookberry.com`, Always Use HTTPS, HSTS, TLS 1.2+, Early Hints, and cookieless Cloudflare Web Analytics enabled)
- **Worker script target:** `rookberry-web` (`workers.dev` public mirror disabled to prevent duplicate indexing)
- **AI Gateway:** `rookberry-ai-gateway` (300s cache TTL, logs enabled, 60 req/min sliding rate limit, auth enabled)
- **Turnstile Widget:** `Rookberry Web` (managed mode, sitekey configured in `apps/web/wrangler.jsonc`)

## 2. Local Cloudflare Runtime Preview (`workerd`)

```bash
pnpm preview:cf
```

This builds `@kerfkit/core` and `@kerfkit/web` and starts `wrangler dev --port 8788` against the real `workerd` runtime:
- `GET /api/health` returns edge runtime status, `aiGatewayId`, and secret configuration flags.
- `GET /api/region?country=GB` returns mapped `marketStandard`, `unitSystem`, and `locale` (production reads `request.cf.country`).
- `POST /api/ai-takeoff` returns `503` until `AI_API_KEY` (and optional `CF_AIG_TOKEN` / `TURNSTILE_SECRET_KEY`) secrets are bound.

## 3. Automated GitHub Actions Deploys

Every push to `main` (or manual `workflow_dispatch`) in `antilopa1144-tech/rookberry-web` runs tests, typecheck, build, `.github/workflows/deploy-cloudflare.yml`, and a live `/api/health` smoke check using `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (`140628216d6b88c1a2fd7a9db3d55825`).

## 4. Custom Domain Setup (`rookberry.com`)

1. Domain `rookberry.com` is active in Cloudflare Registrar (Zone ID `108152bd4e209cc44156df94eba15a8d`).
2. Attached as Worker Custom Domains (`rookberry.com` and `www.rookberry.com`) pointing to `rookberry-web`, with an Edge Dynamic Redirect rule redirecting `www.rookberry.com` to `https://rookberry.com` (301).

## 5. Optional AI Takeoff & Turnstile Secrets

See `apps/web/.dev.vars.example`. Bind production secrets with:

```bash
pnpm --filter @kerfkit/web exec wrangler secret put AI_API_KEY
pnpm --filter @kerfkit/web exec wrangler secret put CF_AIG_TOKEN
pnpm --filter @kerfkit/web exec wrangler secret put TURNSTILE_SECRET_KEY
```
