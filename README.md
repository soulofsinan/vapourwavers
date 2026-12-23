# Vapourwavers

The public portfolio is a static website served by GitHub Pages. The private Studio at `/admin/` manages the published content through Supabase Auth and row-level security. No server or paid compute service is needed.

## Studio

- Sign in once on each trusted device with an approved, email-verified editor account. The browser retains and refreshes the session locally; sign out to clear it on that device. Editor access is rechecked before showing the Studio.
- **Gallery:** upload a video or link to a YouTube video; generate a thumbnail from the uploaded video or choose a custom image, then enter title, place, active package, individual rupee amount, optional description and existing/new section. Previously published entries without details remain available. Edit and replace media in place, or reorder the gallery in Gallery order. Direct video uploads are prepared locally in the browser with a 50 MB storage cap per file. The Media storage panel shows live file bytes, count and estimated remaining space against the Free plan 1 GB reference (not the averaged billing quota).
- **Packages:** create custom packages with names, rupee prices, optional descriptions, and display order. Archive, restore or permanently delete packages; deleting unassigns their reels without deleting any published videos. Automatic uses the latest reel assigned to a package; select a specific reel to override it. Home showcases up to nine real published videos, prioritizing the populated packages and filling unused slots with other published reels. No placeholders are shown; all active packages remain on Packages. Gallery and the separate Reels viewer contain every published reel.
- **Homepage:** change the hero headline, introduction and gallery button text. The home actions also provide the editable About studio disclosure and a See packages link.
- **Website Content:** edit public site text grouped by page, including navigation, studio introduction, contact details and footer. Reset a field or group to its original wording if needed.

The public gallery and Reels viewer show published reels only. Phones and touch tablets use native full-height vertical snap scrolling with fixed bottom navigation; desktops retain arrow, keyboard and wheel controls. Gallery cards show title, price and place; the Reel overlay also shows package and optional description. An individual Reel amount overrides its package rate; legacy entries can display the active package rate. Sound is enabled by default; browsers that block audible autoplay require a playback tap. Page navigation has progressive 3D-style view transitions, with reduced-motion support. The 3D showcase of populated packages, prices and enquiry options use the same database. Changes appear after refreshing the public page (open pages also check for updates periodically).

## Development

Serve the repository from a static HTTP server (`python3 -m http.server 8000`). `data.js` contains the public client configuration. Never commit server/service-role keys or editor passwords.

`src/schema.sql`, `src/catalog.sql`, `src/custom-packages.sql`, `src/site-copy.sql`, `src/delete-package.sql`, `src/storage-usage.sql` and `src/reel-details.sql` document the cumulative Supabase schema. The existing production database already has these; do not re-run them against it. The shared `copy-defaults.js` manifest supplies built-in public copy; Site Content stores overrides only. Public reads are intended. Writes and media management require an approved editor and the existing row-level-security policies.

The 3D stage source is in `src/stage.js`. To rebuild its committed bundle, install Three.js 0.188.0 and esbuild 0.28.2 locally, then run `node src/build.cjs` from the repo root. The DOM carousel also works without WebGL. The isolated catalog migration test runs with `node tests/custom-packages.db.cjs` and `@electric-sql/pglite` installed. Tests never use production credentials or write production records.
