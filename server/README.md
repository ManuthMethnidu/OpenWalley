# OpenWalley trial service

Run from the repository root with Python 3 and the dependency in server/requirements.txt installed.

    python server/trial.py

Open http://localhost:8090 on the same computer. The separate origin starts a fresh LKR ledger. Log transactions on Home. Use Account & sync on both devices, sign in with the same account, and select Sync now. The API merges compatible edits in the browser and requests a choice for divergent edits to one transaction.

For a phone or remote user, put the loopback listener behind the existing VPS HTTPS reverse proxy and set OW_ORIGIN to its exact public origin. The Origin header and secure cookie depend on that address. Protect signup and login with proxy request and connection limits before public exposure. This stage has no verification or password-reset email delivery.

OW_SIGNUP_CAP may lower the 10,000 ceiling. OW_DATABASE_BYTES defaults to 4 GiB and OW_RESERVE_BYTES defaults to 1 GiB free disk. Set these from measured VPS capacity. The local trial imposes a 1 MiB hosted ledger limit. These controls cover app storage and admission. Enforce the hard zero-spend requirement separately in the provider configuration for compute, backups, and network egress before deployment.

OW_DATA defaults to ~/.local/share/openwalley-trial. Keep its generated vault.key private and back it up securely alongside a consistent SQLite backup. Losing the key loses access to hosted ledgers. Sessions expire after seven days. Sync includes ledger records and leaves local metadata, receipt photos, and planning preview data on each device.

Serve the app through this service or proxy the entire origin to it. Do not put the account API or data directory on a static file server.

## Vercel frontend

Import the repository root as an Other/static project. The build command writes a static frontend to the Vercel Build Output API directory. With no OW_SYNC_ORIGIN, setup and the local ledger work, and account registration stays unavailable. For hosted sync, set OW_SYNC_ORIGIN in Vercel to the bare HTTPS origin of the Oracle reverse proxy and redeploy. Set OW_ORIGIN on the VPS to the exact production Vercel origin; preview deployment domains do not share its auth trust or its browser storage. Keep the vault key and database on Oracle. Fresh visitors start at index.html; existing trial ledgers open Home.

Google signup uses the same registration limit and sessions as email signup. Configure a Google OAuth web client with the frontend's exact authorized JavaScript origin and set its public client ID in OW_GOOGLE_CLIENT_ID on the Python service. Install server/requirements.txt and restart the service. Existing password accounts continue to use email. Mobile PWA installation and offline caching use HTTPS on the published frontend, or localhost during development.

### Neon PostgreSQL

For a fresh hosted trial, apply `server/neon.sql` once as the database owner. Create a dedicated login, grant it membership in `openwalley_runtime`, and configure its connection string through `OW_NEON_DATABASE_URL` on the server. Keep the existing vault key in persistent storage. Each request assumes the scoped role. Ledger reads and writes set a transaction-local identity from the authenticated session. The schema enforces ownership even when an application query omits its email filter. Existing SQLite data needs a separate migration before switching a populated deployment.
