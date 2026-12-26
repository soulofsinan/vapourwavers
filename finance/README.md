# VapourLedger
Private small-business receivables and delivery ledger. Same Vapourwavers Admin account; Worker validates the actual Supabase Auth user ID against the OWNER_ID runtime secret and the existing editor allow-list. The public login/asset routes contain no business records, and all data endpoints require authorization.
Cloudflare Workers Free, dedicated D1 production binding DB. Never bind a production database to an untrusted preview. No service role credential required. Create the dedicated empty D1 database and configure OWNER_ID only in Worker secrets; first authorized call creates the idempotent schema. Build with python3 build.py; deploy worker.mjs (or worker.js renamed). No media bucket or existing site table migration.
Amounts are integer paise, and entries are voided rather than deleted. Cash received, billed sales, opening due, and expenses are separate. The invoice JPEG is a simple account statement account-wide, not a statutory GST invoice. CSV and JSON exports are private local downloads. Keep backups safe.
Tests: node test.mjs uses in-memory SQLite and synthetic auth; SERVE=1 node test.mjs with ui-test.cjs in same local execution environment, use local Chromium and Playwright. Never use actual customer records for tests.

## Version 2
The standalone Worker UI supports adding a new customer directly in an entry. The
customer and entry are written together in one atomic D1 batch. The Admin Studio
shortcut uses the same-origin frontend at /vapourwavers/admin/finance/, which
loads the existing studio auth client and uses the same local session. The Worker
allows authenticated API requests from the exact GitHub Pages origin only, in
addition to its own origin. Owner validation remains mandatory for every request.
The standalone Worker link continues to support direct sign-in.

Native-size golden PNG icons are provided for iOS/iPadOS Home Screen and installable desktop apps (180, 192 and 512 pixels).

## Version 3
Delete hides a mistaken entry from normal views and balances; deleted history remains viewable. No existing financial records are erased.

## Version 4
Optional matter, description and note; video work type (shoot + edit, edit only,
shoot only), optional shoot date, poster and video quantities and rates. The
D1 upgrade only adds four columns with safe defaults and preserves existing
rows. Entry editing atomically inserts the corrected entry and retains its
previous version in audit history. Save & Add Next retains customer/date/service
but clears the amount and description. Overview and Reports chart only active
ledger amounts. Generate Bill matches the reference white/navy/green invoice
style, derives Invoice or Payment Received receipt from the selected entry,
and supports editable draft lines, issue date, billed-to, service and JPEG
download without changing the actual ledger.
