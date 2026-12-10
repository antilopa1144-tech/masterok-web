# Cloudflare Workers Deployment Guide

`apps/web` compiles to static HTML/JS/CSS (`apps/web/dist`) paired with an Edge Worker (`apps/web/worker.ts`) routed only for `/api/*` via `run_worker_first`. Static pages incur zero Worker invocations while `/api/health`, `/api/region`, and `/api/ai-takeoff` run at the edge.

## 1. Local Cloudflare Runtime Preview (`workerd`)

```bash
pnpm preview:cf
```

This builds `@kerfkit/core` and `@kerfkit/web` and starts `wrangler dev --port 8788` against the real `workerd` runtime:
- `GET /api/health` returns edge runtime status and binding flags.
- `GET /api/region?country=GB` returns mapped `marketStandard`, `unitSystem`, and `locale` (production reads `request.cf.country`).
- `POST /api/ai-takeoff` returns `503` until AI Gateway secrets are configured.

## 2. First Deploy from Your Machine

Authenticate Wrangler once:

```bash
pnpm --filter @kerfkit/web exec wrangler login
```

Deploy production Worker + static assets:

```bash
pnpm deploy:cf
```

Need a quick temporary URL before connecting an account? Run inside `apps/web`:

```bash
pnpm exec wrangler deploy --temporary
```

## 3. Custom Domain Setup

1. Open Cloudflare Dashboard -> **Workers & Pages** -> `kerfkit-web` -> **Settings** -> **Domains & Routes**.
2. Click **Add** -> **Custom Domain** and enter your domain (e.g. `example.com` and `www.example.com`).
3. Update `packages/core/src/site-config.ts` with your final domain name and brand before rebuilding.

## 4. Automated GitHub Actions Deploys

Add two repository secrets in GitHub (**Settings -> Secrets and variables -> Actions**):
- `CLOUDFLARE_API_TOKEN` (API Token created from the **Edit Cloudflare Workers** template)
- `CLOUDFLARE_ACCOUNT_ID` (Found in Cloudflare Dashboard -> Account Home)

Every push to `main` (or manual `workflow_dispatch`) runs tests, typecheck, build, and `.github/workflows/deploy-cloudflare.yml`.

## 5. Optional AI Takeoff & Turnstile Secrets

See `apps/web/.dev.vars.example`. Bind secrets for production with:

```bash
pnpm --filter @kerfkit/web exec wrangler secret put AI_GATEWAY_URL
pnpm --filter @kerfkit/web exec wrangler secret put AI_API_KEY
pnpm --filter @kerfkit/web exec wrangler secret put TURNSTILE_SECRET_KEY
```
