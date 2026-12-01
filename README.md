# TripSphere

Foundation only. See PROJECT_STATUS.md for actual verification and blockers. No cloud resources are provisioned. Existing projects are never stopped or modified.

Requires Node 24+, npm, Python 3.11+ and Docker Compose. Copy `.env.example` to `.env` privately, replace every placeholder with independent random secrets. JWT_SECRET and SERVICE_SECRET require 64 random characters. Never publish `.env`. Synthetic accounts use `traveler@example.test`, `property_manager@example.test`, `booking_support@example.test`, `administrator@example.test` and your private SEED_PASSWORD. Do not reuse a real password.

Run `./project.ps1 setup` for lockfile installation, `test` for lightweight tests. With adequate RAM only, build images sequentially using `docker compose -p tripsphere build api python web`, start PostgreSQL/Redis, run `./project.ps1 migrate`, then `./project.ps1 seed`. Run seed twice to verify repeatability. Start the remaining services via `./project.ps1 start`; the script refuses when free RAM is below 2.5 GiB. No stack has been started during foundation development.

API: `POST /api/v1/auth/login` accepts email/password; returns ten-minute HS256 JWT and random refresh token. `POST /api/v1/auth/refresh` rotates refresh tokens; replay revokes user sessions. `POST /api/v1/auth/logout` requires Bearer JWT and revokes its session. Keep tokens in memory/secure client storage appropriate to the eventual UI; do not put refresh tokens in browser localStorage. JWT checks include issuer, audience, algorithm and live DB session revocation. `GET /api/v1/me`, admin user list and ownership-filtered reservation lookup establish the access boundary. This foundation does not yet expose booking mutations.

The unexecuted PostgreSQL migration defines an exclusion constraint intended to prevent active allocations for the same room on overlapping half-open dates. Full transaction workflows, expiry, payment integrations, outbox recovery and pricing/ranking rules remain later work. The Python base quote endpoint is explicitly a bounded foundation calculation, not the completed pricing engine.

`docker compose stop` preserves volumes. Never use `down -v` or global Docker prune. The separate tripsphere_app runtime role is configured by project.ps1 migrate using APP_DB_PASSWORD; MIGRATION_DATABASE_URL uses the owner account. These grants remain runtime-unverified. Compose is local-only. PostgreSQL, Redis and Python have no host-published ports. No production deployment is authorized without verified ₹0 account capacity, HTTPS and independent approval evidence.

GitHub workflow is prepared but cannot be claimed executed without a remote/run URL. Standard public-repository Linux CI only after public-publishing checks; do not run paid/private CI without confirmed quotas. Backup/restore/deploy automation intentionally fails closed pending safe targets and capacity. All native command failures must propagate.

