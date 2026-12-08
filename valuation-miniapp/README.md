# Valuation AI / @ValuationAiBot

A standalone Telegram Mini App dedicated exclusively to username valuation (Instagram, TikTok and Telegram). **No catalog, advertising dashboard, or username sales. Service notices default on after /start and can be disabled via /unsubscribe; promotional messages require explicit /subscribe.**

## Architecture
- Static, responsive RU/EN UI and local-only valuation history.\n- Server-side analytics of verified /start, Mini App opens and successful estimates by platform. All aggregate analytics live in private Vercel Blob; neither searched handles nor estimated prices are stored.\n- Private /admin.html dashboard protected by signed Telegram initData and an exact VALUATION_ADMIN_IDS allowlist.
- `/api/estimate` and `/api/estimate-telegram` are authenticated server-side proxies of the SovaZone valuation engines. The bot checks Telegram initData and the user's /start subscriber record before forwarding. Successful evaluations emit event records with only platform and keyed pseudonymous ID; they do not store looked-up names or monetary values.
- Optional `/api/webhook` supports `/start`, `/help`, `/estimate`, `/value`, `/myid` and `/stats` and returns a Web App button. It requires two Vercel environment variables and a Telegram webhook to be registered. No private data is stored.
- Does not depend on the unrelated SovaUsername catalog Mini App.

## BotFather activation (no token in chat)
1. Go to @BotFather → `/setmenubutton` → select `@ValuationAiBot` → set button text `Оценить никнейм` → enter the exact production Mini App URL.
2. Optional: configure Main Mini App in BotFather for a large Launch button; enter the same HTTPS URL.
3. To activate `/start` with an actual Web App button, set `VALUATION_BOT_TOKEN` (sensitive), `VALUATION_WEBHOOK_SECRET` (random 32-64 char string) and `PUBLIC_APP_URL` (public HTTPS site URL) in the **separate Valuation AI Vercel project**, then register the Telegram webhook using the Bot API `setWebhook` method with `secret_token` equal to the configured secret. Never paste the bot token in ChatGPT or commit it to git.

## Privacy
- After /start the bot stores only Telegram chat ID, language, first/last start date and referral source in a private Vercel Blob store, solely to provide bot messages. Service notices default on for users of /start, preserving explicit /unsubscribe. Promotional opt-in remains off by default.
- A username entered for valuation is sent to the pre-existing SovaZone valuation engine; local history is stored in the user's browser only and can be cleared.
- /start enables non-promotional service notices. /subscribe expressly opts into promotional messages, /unsubscribe disables both notices and promotions and stays disabled across future /start, and /delete erases the contact record. No broadcasts are implemented or sent automatically.
- Sharing an estimate links to t.me/ValuationAiBot?start=share, so first-time users enter via /start rather than immediately launching the Mini App.
- External data from the valuation engine is rendered as escaped text.
## Subscriber-only Mini App onboarding
- Telegram initData is HMAC-verified server-side at `/api/access` against the bot token; only users whose private record exists after `/start` may interact with the Mini App UI.
- Direct Main Mini App launches, and the website opened outside Telegram, show a bot-onboarding screen. The public valuation APIs on SovaZone remain independently accessible; this gate protects the Mini App user experience, not those unrelated public APIs.

## Admin statistics (enabled after ID allowlisting)
- Send `/myid` to @ValuationAiBot from your own account. It returns only your numerical Telegram user ID.
- Add the number to `VALUATION_ADMIN_IDS` in the **sova-valuation-ai Vercel project**, target Production (comma-separated IDs are allowed). Never use a Bot API token or an arbitrary visitor username as an administrator credential.
- Redeploy the production project with its root directory `valuation-miniapp` on the main branch.
- Open `/stats` in the bot, then tap `Open statistics`. The dashboard calls `POST /api/admin-stats` with Telegram-signed initData; non-admins and ordinary browser sessions receive no statistics.
- Metrics: total subscriber records, 7/30-day unique active visitors, 30-day valuations by platform, successful evaluations, /start sources, registration events and opt-in users.
- Historical subscriber records are counted if available in private Blob. **Earlier valuation searches cannot be reconstructed**. Analytics records begin at deployment.
- Raw analytics contain a keyed pseudonymous identifier and categorical event only; no raw Telegram ID, searched handles, result prices, private messages or IP data.
- Analytics shown over the last 30 days; older event blobs should be periodically deleted according to the privacy retention policy. The dashboard reads a maximum of 3,000 subscriber records and 10,000 event paths, and reports a truncation warning if limits are reached.
- Marketing consent remains opt-in, separate from service notice preferences and necessary usage metrics. No broadcast sending was added.

## Professional admin dashboard (Nov 25, 2026)
- Admin UI: \`/admin.html\` (alias \`/admin\`). All CSS is served from \`/admin.css\` to satisfy the deployed CSP \`style-src 'self'\`. Do not use inline style blocks.
- Genuine aggregate 7/14/30-day analytics, KPI cards, activity SVG, platform donut, source bars, strict sequential event funnel, recent anonymized event feed, CSV download, refresh and mobile navigation. No synthetic figures, fictitious retention trends or fake real-time uptime.
- Login inside Telegram: \`/stats\` opens a signed Web App panel. Access also requires \`VALUATION_ADMIN_IDS\`, already stored in the separate Valuation AI Vercel project.
- Login in an ordinary browser: send \`/stats\` to the bot. The bot sends a random 80-bit one-time code, valid for 10 minutes. Enter that code on the panel; \`/api/admin-login\` validates it against a private Blob record and sets a signed, Secure, HttpOnly, SameSite=Strict 8-hour cookie. \`/api/admin-stats\` independently checks the cookie or signed Telegram initData on every request. Logout clears the browser session cookie.
- Never share login codes. The code is **not** a bot token or a username. Codes are stored only as keyed-hash blob paths, issued to allowlisted Telegram IDs, and deleted after a successful attempt.
- The CSV report exports aggregates only; looked-up handles, Telegram IDs and prices are not exported.
- The 30-day event scan has limits (10k events/3k subscriber profiles); the dashboard displays a partial-data warning when a cap is reached. Historic valuations before recording was deployed cannot be reconstructed.

## Bot controls (November 26, 2026)
- /start now shows only the open-app button; the former marketing opt-in button is removed.
- `serviceUpdatesEnabled` is set on /start, persists across repeated starts and is disabled by /unsubscribe; /subscribe can re-enable service notices with separate explicit marketing opt-in.
- `newsOptIn` and advertising consent fields remain false/null by default. Historic accounts without the service-notices flag are not counted by the admin service subscriber KPI until the next /start.
- The dashboard separately shows service-notice enabled and explicitly opted-in advertising counts. There is no broadcast job.
- The original icon and VALUATION AI / USERNAME VALUATION labels were restored, changing only the top brand name to SovaZone.com.

## Telegram navigation buttons (November 26, 2026)
- A Telegram private-chat /start, /help, /estimate and /privacy response offers a three-row inline keyboard: **Оценить никнейм** (signed Mini App web_app), **Купить ник** (https://t.me/SovaDigital) + **Продать ник** (https://t.me/SovaUsername) side by side, and **Посетить сайт** (https://sovazone.com/).
- RU and EN messages have translated button labels. These are external channel/website links, not buy/sell functionality inside the Valuation AI Mini App.
- Notification opt-ins are unchanged. Admin replies and subscribe/unsubscribe/delete confirmations do not gain these navigation buttons.

## Interface simplification (November 26, 2026)
- Removed the verbose user-facing analytics/privacy information card below recent valuations. The valuation disclaimer and local-history note remain visible, while `/privacy` in the Telegram bot remains accessible. Event recording, access control and underlying data handling are unchanged.

## Mobile iOS WebView resume and gesture hardening (November 26, 2026)
- Load application stylesheet before the external Telegram SDK; both SDK and local app JavaScript are `defer` and run in original order. Added preconnect for Telegram host. This removes a parser-blocking network request and improves early paint when Telegram recreates the WebView on reopening.
- Use `touch-action:manipulation` on mobile to disable double-tap smart zoom while preserving scroll and pinch accessibility. A mobile-only non-passive `dblclick` fallback prevents default on non-editable UI but not input fields.
- Replace costly fixed blur layers with lightweight radial gradients on touch-screen mobile WebViews. Desktop styling unchanged.
- **Limitation:** Telegram/iOS controls the native WebView lifecycle and may still briefly display its own black loading frame on resume. These changes shorten webpage startup and reduce GPU work, but cannot guarantee the client never displays an OS-owned blank frame.

## Approved matte-black Valuation AI branding (November 26, 2026)
- The Mini App header and favicon use `assets/app-icon.webp`; OG previews use `assets/welcome-banner.jpg`.
- New /start bot greetings display the approved matte-black image via Telegram sendPhoto (RU/EN captions and four existing navigation buttons). Other commands continue using text. On photo errors the bot falls back to normal /start text, preserving functionality.
- Avatar image `assets/bot-avatar.jpg` is uploaded to @ValuationAiBot using operator-authenticated setup `?profile=1`; never modify another bot or expose the token. This action is **not** called on routine deployment or ordinary setup.
- SHA256 checks ensure the exact user-approved image assets were imported, not substitutions.

## Telegram welcome banner delivery fix (2026-11-26)
- Avoid Telegram remote-photo fetching (400 Bad Request on /start). Read the same approved JPEG via server-side fetch and send a multipart upload to Telegram `sendPhoto`, retaining caption and all three rows of inline buttons. Never manually set the FormData Content-Type boundary.
- A protected operator diagnostic on `/api/setup?testWelcome=1` sends one real welcome to the first configured `VALUATION_ADMIN_IDS` recipient only; requires the existing setup key and verified bot identity. It ignores any user-supplied chatId and has no unprotected recipient selection.
- If photo upload fails, bot still sends the original /start text with buttons.

## Complete owl favicon package (2026-11-26)
- The favicon family is installed only on Valuation AI at valuation.sovazone.com, not the separate SovaZone marketplace site.
- ICO (16/32/48), PNG favicons (16/32/48), Apple touch 180, Android chrome 192/512, Windows tile 150, Safari monochrome pinned-tab vector, webmanifest and browserconfig are provided as public static files.
- The monochrome pinned-tab SVG is a simplified vector derived from the approved owl. Safari's mask-icon uses warm-metal `#c9a27a`; dark matte RGB raster icons use the existing approved WebP owl as their source.
- Manifest display is browser rather than standalone because authenticated valuations require a Telegram session.
- The one-time GitHub Actions bootstrapping workflow was deleted after its generated files were committed; no ongoing workflow is required.

## Website valuation metrics (December 8, 2026)

- Website events are sent to the existing SovaZone GA4 stream G-EWEJZZM70H (property 534646838), using event names `sz_val_<platform>_<mode>`. Modes: ai, ai_failed, rule, server_cache, browser_cache, unknown. Only successful displayed results count as website valuations. Browser-cache repeats count as displayed results, not new API invocations. Three token events (input_tokens, cached_tokens, output_tokens) use the numeric value supplied by the actual OpenAI response. No handles, prices, Telegram identifiers, input text or IP addresses are included in these new event payloads.
- Telegram success events retain existing authorization, Blob write count, and historical format compatibility. Optional execution metadata travels in a response header and in the same existing event pathname. Earlier events retain their counts, but execution is unknown. Failed Telegram evaluations are not added to Blob.
- Website data is observed client-side GA4 telemetry, not complete server billing data: tracking blockers, delivery failures and processing delays affect coverage. GA4 days follow the property time zone; Telegram days are UTC. Do not treat browser GA4 and Telegram success counts as exact OpenAI request or billing totals. The OpenAI Usage dashboard remains the source of actual charges.
- The private admin dashboard reads the existing GA4 property only if the production environment variable `VALUATION_GA4_READER_JSON` is configured with a dedicated Google Cloud service account JSON credential. Enable Google Analytics Data API on the Google Cloud project and grant that account Viewer access to GA4 property 534646838 only. Store the JSON directly in the encrypted Vercel Production environment for sova-valuation-ai; do not paste it into chat, commit it, or expose it to frontend code. No paid plan or new storage is required. Do not enable paid billing for this integration.
- The reader requests the analytics.readonly scope, caches successful reports for five minutes within an instance and returns an explicit unavailable/not-configured status on failure. All existing admin authorization checks remain mandatory. Historical website checks before event collection are not reconstructed.
