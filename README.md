# TripSphere

Educational travel and hotel reservation platform using synthetic accounts, properties and bookings. The application includes four role-specific workspaces, live inventory and pricing, reservation holds, cancellation/refund state, a background worker, and sandbox integration boundaries.

## Architecture

- Next.js / TypeScript frontend on port 3111 with a same-origin backend proxy and HttpOnly session cookies.
- Express API on port 4111; PostgreSQL is authoritative for booking and allocation state.
- FastAPI pricing service, Redis-backed worker coordination, and durable database outbox processing.
- Role authorization for travelers, property managers, booking support and administrators; inventory allocation protected by a PostgreSQL exclusion constraint.

## Run locally

Requires Node 24+, npm, Python 3.11+ and Docker Compose. Copy `.env.example` to `.env` privately; replace placeholders with distinct random secrets and use synthetic data only. JWT_SECRET and SERVICE_SECRET require 64 random characters. Configure the local origin consistently; use secure cookies for HTTPS.

Run `./project.ps1 setup` in PowerShell. With sufficient RAM, use `./project.ps1 migrate`, `./project.ps1 seed`, and `./project.ps1 start` according to the script's prerequisites. The script only controls TripSphere and refuses startup when available RAM is insufficient. The web application is at http://localhost:3111 and Swagger at http://localhost:4111/docs.

Demo accounts: traveler@example.test, property_manager@example.test, booking_support@example.test, administrator@example.test. Use the private synthetic SEED_PASSWORD configured during seeding. No real card details or production data.

## Verification

[GitHub Actions — Runtime verification](https://github.com/Naik1437/TripSphere/actions/workflows/runtime.yml) records actual results for migrations, repeatable demo seeding, database/backup regressions, API authentication and worker behavior, frontend build, Swagger, browser flows and container builds. Check the latest run rather than inferring completion from configuration.

Run lightweight tests with `npm test` and `npm --prefix apps/web test`, and frontend type checking with `npm --prefix apps/web run typecheck`. Browser tests require the isolated seeded runtime and E2E environment described in the workflow. Stripe browser verification requires explicit test-mode credentials and signed callback configuration; it is skipped without them.

## Documentation and limitations

- [Operations, backup/restore and incident drills](docs/public/OPERATIONS.md)
- [Postman collection](docs/public/TripSphere.postman_collection.json)
- OpenAPI JSON at `/openapi.json`; Swagger UI at `/docs`.

The standard local stack and public CI are verification environments, not public application hosting. External payment, email and geocoding behavior depends on configured sandbox providers. Production deployment, off-host backup scheduling and independent release approval are not claimed verified. Keep environment files, private assessment material and backups out of GitHub; use `docker compose stop` to preserve local volumes.
