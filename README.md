# Vapourwavers

The public portfolio is a static website served by GitHub Pages. The private Studio at `/admin/` manages the published content through Supabase Auth and row-level security. No server or paid compute service is needed.

## Studio

- Sign in once on each trusted device with an approved, email-verified editor account. The browser retains and refreshes the session locally; sign out to clear it on that device. Editor access is rechecked before showing the Studio.
- **New Reel:** choose an uploaded video or a YouTube link first; generate a thumbnail from the uploaded video or choose a custom image, then enter title, existing/new place, active package, optional description and existing/new section. No separate reel price is entered; the selected package supplies the price. Previously published entries without details remain available. The Gallery tab contains published Reel management only; Edit opens the Reel editor. Edit and replace media in place, or reorder the gallery in Gallery order. Direct video uploads are prepared locally in the browser with a 50 MB storage cap per file. The Media storage panel shows live file bytes, count and estimated remaining space against the Free plan 1 GB reference (not the averaged billing quota).
- **Packages:** create custom packages with names, rupee prices, optional descriptions, and display order. Create regular packages; edit an existing package to start a seasonal discount with a separate amount, optional event label, and adjustable server-clock duration (1–365 days). The same package ID, normal price and Reel links remain intact; the discounted price automatically reverts to normal when the offer ends. Archive, restore or permanently delete packages; deleting unassigns their reels without deleting any published videos. Automatic uses the latest reel assigned to a package; select a specific reel to override it. Home showcases up to nine real published videos, prioritizing the populated packages and filling unused slots with other published reels. No placeholders are shown; all active packages remain on Packages. Gallery and the separate Reels viewer contain every published reel.
- **Places:** add public place names manually; uploading or editing a reel automatically records its selected/new place. Case-insensitive duplicate names use the canonical spelling. The public Places to Shoot page lists names, real reel covers when available and links to place-filtered Gallery.
- **Homepage:** change the hero headline, introduction and gallery button text. The home actions also provide the editable About studio disclosure and a See packages link.
- **Website Content:** edit public site text grouped by page, including navigation, studio introduction, contact details and footer. Reset a field or group to its original wording if needed.

The public homepage leads with its animated 3D showcase, followed by text and actions. Its dark plum/pink-violet theme and responsive footer apply across public pages. The public gallery and Reels viewer show published reels only. Phones and touch tablets use native full-height vertical snap scrolling with fixed bottom navigation; desktops retain arrow, keyboard and wheel controls. Home 3D cards show video title, assigned package, amount and verified like count; Gallery cards show title, assigned package, amount and place; the Reel overlay also shows package and optional description. Prices always come from the currently linked active package or qualifying seasonal offer; unassigned reels have no displayed price. Legacy per-reel amounts are preserved in storage but no longer used. Reels attempt audible autoplay, fall back to muted looping playback if the browser blocks sound, and provide an explicit Unmute/Play control. Visitors can like or unlike once per browser token and publish comments directly without logging in. Gallery counts use server aggregates. Admins can view engagement, delete individual abusive comments, or reset likes for one reel after confirmation. Rate limits bound public writes; no IP collection or paid service is required. Page navigation has progressive 3D-style view transitions, with reduced-motion support. The 3D showcase of populated packages, prices and enquiry options use the same database. Changes appear after refreshing the public page (open pages also check for updates periodically).

## Development

Serve the repository from a static HTTP server (`python3 -m http.server 8000`). `data.js` contains the public client configuration. Never commit server/service-role keys or editor passwords.

`src/schema.sql`, `src/catalog.sql`, `src/custom-packages.sql`, `src/site-copy.sql`, `src/delete-package.sql`, `src/storage-usage.sql`, `src/reel-details.sql`, `src/reel-engagement.sql`, `src/seasonal-packages.sql`, `src/seasonal-linked-offers.sql` and `src/places-and-package-pricing.sql` document the cumulative Supabase schema. The existing production database already has these; do not re-run them against it. The shared `copy-defaults.js` manifest supplies built-in public copy; Site Content stores overrides only. Public reads are intended. Writes and media management require an approved editor and the existing row-level-security policies.

The 3D stage source is in `src/stage.js`. To rebuild its committed bundle, install Three.js 0.188.0 and esbuild 0.28.2 locally, then run `node src/build.cjs` from the repo root. The DOM carousel also works without WebGL. The isolated engagement SQL test runs with `node tests/reel-engagement.db.cjs` and `@electric-sql/pglite` installed. The isolated catalog migration test runs with `node tests/custom-packages.db.cjs` and `@electric-sql/pglite` installed. Tests never use production credentials or write production records.

Editors can delete a place after confirming its exact linked reel count; removing a place clears only the location label and preserves every video.

### Optional, first-party Studio analytics

Apply `src/analytics.sql` after the existing schema. Never add
`analytics_private` to the exposed Data API schemas. No API keys beyond the
existing public publishable key are needed. The Studio uses its existing
verified editor login. The browser stores only a per-tab consent choice and
random session key (30 minutes idle, at most 24 hours); there are no analytics
cookies, full referrers, raw browser strings, exact device models or geographic
fields. The trial is observational: anonymous submissions can be spoofed, and
consent, privacy tools and ingestion limits mean counts are not traffic totals.
YouTube playback is not measured: existing embeds are not modified or observed.

The database rejects old keys and report events are bounded to 30 days.
Ingestion prunes stored events opportunistically, at most hourly. If no traffic
arrives, physical pruning waits for the next eligible event unless the optional
daily database job below is enabled. For a physical 30-day retention clock even
on an idle site, use Supabase's native database Cron (pg_cron; no external
scheduler). Review availability on your project before enabling it. Apply once
as the project database owner after installing pg_cron, e.g.:

```sql
select cron.schedule('vw-analytics-prune','0 * * * *',
$$delete from analytics_private.analytics_events where received_at < now()-interval '30 days';
delete from analytics_private.analytics_sessions s where arrived_at < now()-interval '30 days'
and not exists(select 1 from analytics_private.analytics_events e where e.session_id=s.id);$$);
```

The setup intentionally makes no change to existing reel engagement, user
accounts, or media permissions. A browser that declines can still use all pages.

### Aggregate-only analytics (replaces the old opt-in visit log)

Apply `src/aggregate-analytics.sql` after the v42 analytics migration. It
revokes the old write and read RPCs; legacy visitor rows are isolated, preserved,
and available only to the database owner, not the current Studio. Do not expose
either private analytics schema through the Data API. The new counter accepts
only an event, allowlisted page/reel, and broad device category. No visitor or
session ID is generated, nor are IP address, full referrer URL, user agent,
OS/browser model, or timestamps for individual visits stored in the counters.
Network providers may independently handle routine HTTP connection data.

The site has no consent popup. A nonblocking footer option turns anonymous
counts off for the tab; previously declined consent and browser DNT/GPC signals
remain honored. Approximate visits are counted only on external/no-referrer
entry page loads, not unique people. Page loads and meaningfully played HTML5
reels count once per open page (in-memory dedup); reloads may count again.

Every accepted event updates four aggregate counters: current day, month, year
(IST), and all time since rollout. On the first accepted event of each new day,
obsolete period rows are removed and removed reel IDs collapsed into a shared
total. No daily history of older visitors is retained and no paid cron is
needed. Older period buckets may remain until new traffic arrives, but reports
read only current requested period or lifetime counters. All-time aggregate
totals do not include old v42 opt-in tracking records.

### Booking requests (free-plan deployment)

Apply `src/booking-requests.sql` once to the existing Supabase project before publishing the booking UI. It assumes the current in-place package offers schema. Leave `booking_private` out of Data API exposed schemas. The site uses only a publishable key to submit; viewing and changing request status require an existing verified Studio editor. Do not add service keys to the site.

A submitted request is not a confirmed booking, takes no payment and sends no automatic message. Studio shows the price at the time of request and leaves client contact to its Call button. General WhatsApp contact remains separate. The anonymous endpoint has a site-wide per-minute/day cap, a per-number cap and a bounded inbox. The migration prunes closed requests whose shoot date has passed after 90 days, and other unconfirmed past-shoot requests after 365 days, during subsequent submissions. Confirmed and upcoming requests are never automatically deleted; it does not install a paid job.

Apply `src/booking-request-delete.sql` after the booking schema to enable the Studio Delete request option. It requires an authorized editor and explicit confirmation. It removes the request rather than closing it; no client notification is sent.

Apply `src/booking-contact-leads.sql` after the delete migration to enable Talk to us and Callback. All request types share the same anonymous quotas and private editor inbox. Confirmed/upcoming requests remain protected; callback/enquiry retention uses creation date. WhatsApp opens only on explicit link tap; no automatic message is sent.
