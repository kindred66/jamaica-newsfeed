# Jamaica Newsfeed

Full-stack Jamaican News Aggregator, Government Program & Public Notice Alert feed, and monetizable PWA monorepo.

## Structure

- `supabase/migrations/` — PostgreSQL + `pgvector` + `pg_trgm` schema, RLS policies, ad counter RPCs, and seeded non-paywalled Jamaican sources (JIS, Nationwide 90FM, CVM TV, TVJ, Jamaica Observer, Western Mirror).
- `worker/` — Cloudflare Worker running on a `*/15 * * * *` Cron Trigger to ingest RSS, WordPress JSON, and HTML sources, normalize timestamps to `America/Jamaica`, strip tracking parameters, detect parishes & government programs, and cluster stories neutrally.
- `web/` — Next.js App Router PWA configured for Vercel with category/parish filtering, dedicated Gov Programs & Public Notices tab, multi-source attribution pills, toggleable `<AdSlot />` monetization, and Web Push alerts.

## Setup

### 1. Worker (`/worker`)
```bash
cd worker
npm install
cp .dev.vars.example .dev.vars   # fill SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY
npm test
npm run dev
```

For production on Cloudflare:
```bash
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npm run deploy
```

### 2. Web (`/web`)
```bash
cd web
npm install
cp .env.example .env.local       # fill NEXT_PUBLIC_SUPABASE_URL & keys
npm run dev
```
