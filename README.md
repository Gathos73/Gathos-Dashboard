# Gathos user dashboard

Standalone Next.js App Router dashboard for `dashboard.gathos.com`. It is intentionally separate from both the public Vite site in `../gathos` and the internal console in `../admin`.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app runs on <http://localhost:3002> and expects the FastAPI backend on <http://localhost:8000>.

For UI work without a running backend, set `DASHBOARD_DEMO_MODE=true` in `.env.local`. Demo mode is accepted only while `NODE_ENV=development` and never bypasses production authentication.

## Production configuration

The `.com` frontend is canonical; Vercel permanently redirects the `.live` custom domain to the matching `.com` path and query. The server-only `BACKEND_URL` may use either healthy API hostname. On FastAPI, set `DASHBOARD_URL=https://dashboard.gathos.com`, `COOKIE_DOMAIN=.gathos.com`, `WORKOS_API_KEY`, `WORKOS_CLIENT_ID`, and `WORKOS_REDIRECT_URI=https://api.gathos.com/auth/callback`. Register that exact HTTPS callback in WorkOS. AuthKit provides social login and configured SSO alongside the existing Gathos email/password fallback; both flows issue the same Gathos session cookie.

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
