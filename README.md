# Gathos user dashboard

Standalone Next.js App Router dashboard mounted at `gathos.com/dashboard`. It is intentionally separate from both the public Vite site in `../gathos` and the internal console in `../admin`.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app runs on <http://localhost:3002/dashboard> and expects the FastAPI backend on <http://localhost:8000>.

For UI work without a running backend, set `DASHBOARD_DEMO_MODE=true` in `.env.local`. Demo mode is accepted only while `NODE_ENV=development` and never bypasses production authentication.

## Production configuration

The `.com` frontend is canonical; Vercel permanently redirects the `.live` custom domain to the matching `.com` path and query. The server-only `BACKEND_URL` may use either healthy API hostname. On FastAPI, set `DASHBOARD_URL=https://gathos.com/dashboard`, `COOKIE_DOMAIN=.gathos.com`, `WORKOS_API_KEY`, `WORKOS_CLIENT_ID`, and `WORKOS_REDIRECT_URI=https://api.gathos.com/auth/callback`. Register that exact HTTPS callback in WorkOS. AuthKit provides social login and configured SSO alongside the existing Gathos email/password fallback; both flows issue the same Gathos session cookie.

## Security boundary

The catch-all route under `app/api` is an explicit user-API allowlist. It does not forward `/api/admin`, test-only subscription activation, raw database routes, or arbitrary backend paths. Mutations require a same-origin browser request, and credentials remain in the HTTP-only `gathos_session` cookie.

## Generation history

The Generations section lists the signed-in user's generations with status and
product filters. Details show input data, errors, attempts, timestamps, and output
files. Pending work refreshes automatically. Retry uses the backend's eligibility
checks, and downloads use the owned-asset endpoint.

## Session verification and account reuse

Optionally set server-only `SESSION_SECRET` to the same value as FastAPI. This enables
local HMAC verification and expiry checks of the existing cookie (no JWT migration).
Never expose it through `NEXT_PUBLIC_`: this shared secret also permits signing.
Without it, account reads retain backend verification and are not cached.

The protected layout and profile read account data from `/api/auth/me`, including the
backend's display name for standard and custom plans. These and other pages that need
fresh plan, billing, or profile fields reuse
`/api/auth/me` account data for up to 30 seconds, keyed by a hash of the complete session token in
bounded process memory. Missing or invalid cookies do not call the backend. Protected backend APIs
remain responsible for current authorization; session and cached account data are only for
rendering.

Mutations and explicit `/api/auth/me` reads invalidate this process's account cache
before and after forwarding. Subscription confirmation keeps its live polling.
Other server instances and out-of-band account edits become visible after the
30-second TTL; no distributed cache or infrastructure is required.

## Voice previews

The library and audio are published to the existing voice-samples R2 bucket.
The backend caches the R2 catalog for 60 seconds; playback redirects to a fresh
signed R2 URL. Browsing and playback never contact the proxy or TTS servers,
and preset audio is not bundled in the dashboard.

Publish or refresh the full library from `backend/`:

```bash
python -m scripts.sync_preset_voices --source-directory /path/to/voices
```

The sync command fetches the live proxy catalog, imports every preset and actor
recording from the supplied local files or CSV links, and publishes the catalog only after all uploads succeed. Audio
uses immutable content-based keys; failed imports leave the published library
intact. Existing custom recordings are untouched. Run the command again when
voices are added, removed, or replaced. Backend workers see updates within 60
seconds and can keep using their last catalog during an R2 outage.

The command uses the backend's existing `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `PROXY_URL`, and `PROXY_API_KEY` settings.
The directory option still checks the live catalog and requires every listed
recording, so a partial local collection cannot replace the full library.
Once imported, playback requires only the backend and R2. Demo mode also needs
an authenticated backend for presets.

To import a supplied voice-source CSV together with the original recordings:

```bash
python -m scripts.sync_preset_voices \
  --sources-csv '/path/to/New Voice Speakers - English.csv' \
  --source-directory ../Gathos-Omnivoice/voices
```

CSV sources take precedence over local files and use the `Actual Name` API ID
and `Voice Sample (public link)` columns. Public Google Drive links are downloaded
and checked for WAV/MP3 audio, preventing sharing/login pages from being uploaded
as recordings. The import uses the existing proxy catalog endpoint only.

## Self-hosted environment isolation

Set server-only `APP_ORIGIN` to the external HTTPS origin when a reverse proxy
forwards to a local listener. Browser mutations must match this configured
origin; forwarded client headers do not select the allowed origin.

Set server-only `COOKIE_PREFIX` to the same value as the backend (for example
`dev_`) when environments share a parent domain. The default empty prefix
preserves existing cookies. Keep session signing secrets separate between
environments. The dashboard referral route also accepts `COOKIE_DOMAIN`.

Build-time `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_API_URL` select landing-page links and API examples. These are public URLs, never credentials.

## Offer redemption

`/redeem/{token}` shows a personal offer without consuming it. Customers sign in
or create an account, select an eligible plan, and continue to account-bound
Dodo checkout. Password login/signup and OAuth preserve the redemption route.
Cancellation returns to the saved selection; successful payment confirmation
returns to the dashboard home. The matching backend and migration
`0042_customer_offers` are required. Campaign emails also link to
`/offers/unsubscribe/{token}`, which asks for confirmation before recording a
sales-email opt-out. Campaign support requires backend migration `0043_offer_campaigns`.

## Unified-domain rollout

The app is built with `basePath: "/dashboard"`. Next.js owns prefixes on `Link`,
router navigation, and server redirects. `lib/paths.ts` adds the prefix for fetch,
EventSource, browser navigation, media, and external OAuth return URLs. Keep these
uses separate to avoid `/dashboard/dashboard` URLs. Backend URLs remain unchanged.

Cloudflare's `gathos-dashboard-router` Worker forwards dashboard requests directly
to `https://gathos-dashboard.vercel.app`, preserving the prefix. The code and
Cloudflare setup guide are in the landing repository at `cloudflare/README.md`.
The landing Vercel project has no dashboard rewrites. Keep the upstream alias
available; do not redirect it to the public domain or the proxy will loop.

Deployment checklist (changes span three repositories):

1. In Cloudflare, bypass cache for `gathos.com/dashboard` and every path beginning
   `/dashboard/`. Example Cache Rule expression:
   `(http.host eq "gathos.com" and (http.request.uri.path eq "/dashboard" or starts_with(http.request.uri.path, "/dashboard/")))`.
   Make sure no later rule overrides the bypass. Never cache dashboard HTML, API
   responses, or React Server Component responses, even under a Cache Everything
   rule. Keep DNS pointing at landing and proxied. Create the Worker from
   landing's `cloudflare/dashboard-worker.mjs` and attach the Route
   `gathos.com/dashboard*` after the upstream is ready. Its boundary check passes
   similarly named paths to landing. Keep Workers Caching disabled and use fail
   closed. The trailing wildcard covers queries on the bare `/dashboard` path.
2. Set dashboard `APP_ORIGIN=https://gathos.com`,
   `NEXT_PUBLIC_SITE_URL=https://gathos.com`, and
   `NEXT_PUBLIC_API_URL=https://api.gathos.com`. Keep `BACKEND_URL`, cookie names,
   cookie domain, session secret, and BFF signing settings aligned with backend.
   `APP_ORIGIN` has no path. If `NEXT_PUBLIC_DASHBOARD_URL` is set, use
   `https://gathos.com/dashboard`.
3. Deploy the dashboard build and verify the upstream at
   `https://gathos-dashboard.vercel.app/dashboard/login` (asset URLs must begin
   `/dashboard/_next/`). Production deployment protection must permit the proxy
   to reach that upstream.
4. Deploy backend's auth retry update with
   `DASHBOARD_URL=https://gathos.com/dashboard`, `COOKIE_DOMAIN=.gathos.com`, and
   `https://gathos.com` in its credentialed CORS origins. Keep the registered OAuth
   callback on the API host. This also moves generated checkout and email links.
5. Set landing `VITE_DASHBOARD_URL=https://gathos.com/dashboard`. If its server-only
   `DASHBOARD_URL` is present, set it to the same value. Activate the Cloudflare
   route once dashboard/backend are ready, then deploy landing's links and service
   worker together. Its service worker excludes dashboard requests and clears
   the previous landing cache on activation.
6. Verify public direct loads/reloads, password and provider login, logout, referral
   attribution, plan selection, checkout success/cancellation, offer redemption,
   voice playback, generation streams, downloads, and desktop login. Confirm
   Cloudflare does not return cached personalized responses. Real OAuth and payment
   flows need a deployed environment and cannot be fully verified by local tests.
7. `next.config.ts` redirects the old dashboard hostnames to
   `https://gathos.com/dashboard` plus their original path and query. These
   host-scoped redirects preserve existing `/dashboard` prefixes and leave the
   `gathos-dashboard.vercel.app` upstream available to the Worker. They also keep
   existing CTAs, email links, and backend OAuth/checkout returns working during
   the transition to canonical URL settings.

Cloudflare Workers handles edge routing; a managed Vercel Microfrontends group
and landing-side external rewrites are not used. Workers request/CPU limits and
normal Vercel dashboard delivery/function limits still apply. The landing rewrite
hop and its 120-second external proxy timeout are removed. Generation tracking
still needs to reconnect or poll when connections drop.

Local production verification: `npm run build`, then `npm start` (or the packaged standalone server), then open
`http://localhost:3002/dashboard/login`. For self-hosting the landing server,
configure equivalent `/dashboard` proxy routes on your edge before its landing
fallback; `landing/server.mjs` itself is an SSR server, not the edge proxy.

Rollback requires redeploying the previous dashboard and landing builds together
and restoring backend/landing dashboard URL settings to the previous hostname,
plus removing the Cloudflare Worker route.

Validation for this migration: dashboard and landing production builds passed,
as did dashboard lint/typecheck, 30 focused dashboard tests, 29 backend auth tests,
13 landing desktop/editorial tests, and the service-worker privacy test. A local
production HTTP check verified prefixed assets, authentication redirects, API
forwarding, mutation origin checks, denied admin routes, OAuth return queries,
referral cookie scope, and SSE with a stub backend. The complete dashboard suite
also has three existing failures reproduced from its unchanged HEAD: one general
API-key grant test and two STT examples expecting the old `.live` API hostname.

Cloudflare routing validation: `npm run test:cloudflare` in landing passes all
nine routing/service-worker tests. Wrangler's dry-run deployment also bundles the
Worker successfully without bindings. Landing lint, production build, and the
desktop/editorial suites pass after removing the Vercel rewrites. These checks
do not activate or validate the live Cloudflare route.
