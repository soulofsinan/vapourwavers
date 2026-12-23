# Vapourwavers R2 media service

This Worker is a staged implementation, not a deployed endpoint. Cloudflare
R2 activation and a private **Standard** bucket are required. Use Workers
Free; do not upgrade to Workers Paid. Bind the bucket as `MEDIA`. Keep R2.dev
and custom public bucket access disabled; public video playback uses the
Worker's `/media/<uuid>.mp4` route.

`GET /usage` requires a valid Supabase access token and approved-editor status
and returns actual object bytes plus the application ceiling (8,000,000,000
bytes). `PUT /upload/<uuid>.mp4` limits each video to 50 MB and uses a global
conditional lock and full bucket accounting to refuse excess uploads.
`DELETE /upload/<uuid>.mp4` checks for an existing R2-backed reel before deleting;
it fails closed until the movie_provider database migration is deployed.

The 8 GB ceiling applies to uploads through this Worker into its dedicated
bucket, not account-wide R2 billing. Other buckets, direct dashboard uploads,
and high operation counts can result in charges. R2 Standard's provider allowance
is 10 GB-months of storage and free request allowances. The app ceiling is
not a Cloudflare billing hard cap. Never use Infrequent Access. The upload
lock is a zero-byte object; if a crash leaves it, clear it only after checking
that no upload or removal is in flight. No automatic stale-lock deletion.

Test without a Cloudflare account: `node cloudflare/worker.test.mjs`.
