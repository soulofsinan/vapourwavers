# Vapourwavers

The public portfolio is a static website served by GitHub Pages. The private Studio at `/admin/` manages the published content through Supabase Auth and row-level security. No server or paid compute service is needed.

## Studio

- Sign in once on each trusted device with an approved, email-verified editor account. The browser retains and refreshes the session locally; sign out to clear it on that device. Editor access is rechecked before showing the Studio.
- **Gallery:** upload a video or link to a YouTube video; add a thumbnail, title, section and optional package. Edit and replace media in place, or reorder the gallery in Gallery order. Direct video uploads are prepared locally in the browser with a 50 MB storage cap per file.
- **Packages:** edit names, rupee prices and display order. Automatic uses the latest reel assigned to a package; select a specific reel to override it. Home showcases up to nine real published videos, prioritizing the populated packages and filling unused slots with other published reels. No placeholders are shown; all nine packages remain on Packages. Gallery contains every published reel.
- **Homepage:** change the hero headline, introduction and button text.

The public gallery shows published reels only. The 3D showcase of populated packages, prices and enquiry options use the same database. Changes appear after refreshing the public page (open pages also check for updates periodically).

## Development

Serve the repository from a static HTTP server (`python3 -m http.server 8000`). `data.js` contains the public client configuration. Never commit server/service-role keys or editor passwords.

`src/schema.sql` and `src/catalog.sql` document the initial Supabase schema and catalog migration. The existing production database already has both; do not re-run them against it. Public reads are intended. Writes and media management require an approved editor and the existing row-level-security policies.

The 3D stage source is in `src/stage.js`. To rebuild its committed bundle, install Three.js 0.188.0 and esbuild 0.28.2 locally, then run `node src/build.cjs` from the repo root. The DOM carousel also works without WebGL.
