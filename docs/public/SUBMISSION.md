# TripSphere submission dossier

Travel search, hotel inventory and reservations for an educational sandbox using synthetic data. The evidence below distinguishes local CI, public production, and isolated Preview.

## Submission identifiers

| Item | Evidence |
|---|---|
| Repository | https://github.com/Naik1437/TripSphere |
| Protected repair PR | https://github.com/Naik1437/TripSphere/pull/1 |
| Tested application SHA | `ef34ff390fae1e037cb841c23bb3bea59d0dc476` |
| Executed green CI | https://github.com/Naik1437/TripSphere/actions/runs/46710647523 |
| Passing jobs | runtime; containers |
| Playwright on that run | 7 passed, 1 Stripe credential-gated test skipped |
| Public HTTPS | [Production](https://tripsphere-psi.vercel.app) · [Isolated Preview](https://tripsphere-stripe-d074406-20261201.vercel.app) |
| Review | Required independent GitHub approval; user-reported Claude audit does not supply that approval |

The application baseline above has green runtime and containers jobs. The release and documentation follow-up has its own PR checks. The hosted instances predate the map repair, while the genuine Stripe evidence below came from an isolated Preview of d074406.

## Functionality and service architecture

Travelers search destinations/dates, filter results, inspect properties and compare rooms, obtain authoritative itemized quotes, enter guests, acquire a timed hold, submit a sandbox payment when configured, and review itinerary/cancellation/refund status. Property managers maintain only assigned property inventory and rates. Support agents investigate assigned reservations and reconcile provider state. Administrators inspect users, notification delivery and failed jobs. Counts and results come from the API rather than hardcoded business dashboards.

```mermaid
flowchart LR
 B[Browser] --> N[Next.js / TanStack Query]
 N -->|same-origin cookie gateway| E[Express REST API]
 E -->|validated service requests| F[FastAPI Decimal pricing / ranking]
 E --> P[(PostgreSQL)]
 E --> R[(Redis)]
 W[BullMQ worker] --> R
 W --> P
 E --> S[Stripe sandbox when configured]
 S -->|signed callback| E
 W --> M[Resend or explicitly mocked capture]
 E --> G[Optional Open-Meteo geocoding]
```

Express owns authoritative mutations. FastAPI computes prices/ranking from validated inputs; it does not independently own inventory. PostgreSQL holds business truth; Redis caches/dispatches jobs. Durable outbox records allow pending work to be reconstructed. Compose runs all six services locally. The public Vercel stack uses Next.js, Express and FastAPI service bindings, Neon PostgreSQL, and Vercel Queues with a PostgreSQL outbox. Cloud execution replaces Redis and the persistent BullMQ process. Evaluator acceptance of that substitution remains outstanding.

Required technologies are present: Next.js App Router, React, TypeScript, Tailwind, TanStack Query, Zod, Express, FastAPI/Pydantic, PostgreSQL, Redis/BullMQ, Docker/Compose and GitHub Actions. `node-postgres` with explicit repositories/SQL migrations is the justified query-layer choice, not a claim to use an ORM. Vitest/React Testing Library, Supertest, pytest/HTTPX and Playwright have executable tests.

## Database and reservation integrity

```mermaid
erDiagram
 USERS ||--o{ SESSIONS : authenticates
 USERS ||--o{ PROPERTY_MEMBERSHIPS : scopes
 PROPERTIES ||--o{ PROPERTY_MEMBERSHIPS : permits
 PROPERTIES ||--o{ ROOM_TYPES : contains
 ROOM_TYPES ||--o{ ROOMS : contains
 ROOMS ||--o{ ROOM_INVENTORY_NIGHTS : supplies
 ROOM_TYPES ||--o{ RATE_PLANS : prices
 RATE_PLANS ||--o{ RATE_RULES : configures
 CANCELLATION_POLICIES ||--o{ RATE_PLANS : governs
 RATE_PLANS ||--o{ QUOTES : snapshots
 QUOTES ||--o{ HOLDS : authorizes
 HOLDS ||--o| RESERVATIONS : creates
 HOLDS ||--o{ ROOM_ALLOCATIONS : protects
 RESERVATIONS ||--o{ RESERVATION_GUESTS : includes
 RESERVATIONS ||--o{ PAYMENTS : receives
 PAYMENTS ||--o{ REFUNDS : compensates
 PAYMENTS o|--o{ PROVIDER_EVENTS : reconciles
 RESERVATIONS ||--o{ NOTIFICATIONS : reports
 OUTBOX_JOBS o|--o| NOTIFICATIONS : dispatches
```

Seven versioned migrations define keys, constraints, session revocation, rate/policy snapshots, idempotency records, audit history and durable jobs. Restricted runtime credentials differ from the migration owner; audit edits/deletes and schema changes are denied to the application role. The additive seed can be rerun without resetting previous data. Synthetic fixtures include two room categories, assigned/unassigned properties and a clearly synthetic cancelled booking; no fake confirmed payment is seeded.

Holds run in PostgreSQL transactions. Room rows are locked in deterministic order, stale holds are released, every night is checked, and a room/date-range exclusion constraint rejects overlapping active allocations. Half-open `[check-in, check-out)` dates allow adjacent stays. Creation atomically records reservation, guests, allocation, idempotent result and expiry outbox job. Redis locks are not the correctness boundary.

Confirmation requires provider-verified sandbox success matching amount/currency and an unexpired active hold; signed callback duplicates are deduplicated. Failure or expiry cannot leave a confirmed booking. Late/mismatched success enters review/compensation. Cancellation releases inventory once and records a refund job; provider-pending refunds are not called successful. Bounded transaction retries handle deadlocks. The worker's periodic expiry sweep and persistent outbox cover missed dispatch/restart scenarios.

Money uses integer minor units in PostgreSQL/API and Python Decimal with explicit rounding. Seasonal and occupancy adjustments precede discounts, nightly half-up rounding and taxes. Cancellation uses a versioned policy and timezone-aware cutoff. Current currency handling assumes two decimal places; check-in cutoff currently uses local midnight. Ranking is deterministic availability-descending, minimum base-price-ascending and stable ID. These limitations are explicit rather than generalized currency/check-in support claims.

## Security and integration boundaries

Passwords are salted and scrypt-hashed. Access JWTs have issuer/audience/algorithm/expiry checks plus live database session revocation; refresh tokens are hashed, rotated and revocable. The browser gateway uses HttpOnly SameSite cookies and requires Origin and Host to match configured WEB_ORIGIN. Login errors are visible. Resource ownership/property membership is enforced server-side. Input validation, parameterized SQL, login throttling, safe errors, security headers and request IDs are implemented.

The repaired login defect was demonstrated as HTTP 403 with no cookies: Next normalized the internal URL to localhost while browser Origin/Host used 127.0.0.1. Configuration-based validation fixed it without accepting arbitrary origins or forwarded headers. Green CI observed HTTP 200 and both cookie names without logging token values.

Stripe Elements and signed callbacks were verified against genuine Stripe test-mode payments on Preview. Resend delivery requires existing sender, key and test recipient credentials. Local capture persisted MOCK_CAPTURED and sent no email. Hotel inventory uses synthetic fixtures.

## Testing, CI/CD and recovery

Green CI executed real PostgreSQL overlap/expiry/duplicate/mismatch/rollback/outage regressions; HTTP-level races and callback/cancellation checks; four-role login/session/authorization; React and origin tests; browser role workflows; Swagger rendering; measured pricing/ranking; full Docker runtime; private PostgreSQL/Redis networking; and worker restart recovery. Independent approval and verification of the next production release remain outstanding.

Measured on the recorded CI runner: 100 × 365-night pricing calculations took 0.0794 seconds; 1,000 × 100-property ranking runs took 0.1528 seconds, with correctness assertions. These are workload-specific measurements, not service SLAs. Isolated pg_dump/restore count checks passed. Offsite encrypted backup scheduling and external alerting are not proven.

Five controlled incident drills cover competing bookings, stale inventory, payment mismatch, cancellation transaction failure and provider outage. Reproduction, causal conditions, protections and regression files are mapped in [OPERATIONS.md](OPERATIONS.md). They are synthetic drills, not invented historic production incidents.

Main requires the runtime and containers checks and an independent approving review, with administrator enforcement and no force pushes/deletion. No merge, release approval or deployment has been fabricated. An initial one-day diagnostic artifact was created; later uploads are gated because the token cannot read free storage quota. Do not assume that artifact remains available after retention expires. Private retained logs and CI logs provide the durable submission references.

## Hosted booking service and data flow

```mermaid
sequenceDiagram
 participant B as Browser
 participant N as Next.js gateway
 participant E as Express
 participant F as FastAPI
 participant P as Neon PostgreSQL
 participant S as Stripe test sandbox
 participant Q as Vercel Queues
 B->>N: Search, quote and hold
 N->>E: Authenticated request
 E->>F: Rank inventory or compute quote
 E->>P: Hold with row locks and expiry outbox
 E->>Q: Publish delayed expiry job
 E->>S: Create sandbox PaymentIntent
 S->>E: Signed payment webhook
 E->>S: Retrieve and verify PaymentIntent
 E->>P: Deduplicate event and update booking
 Q->>E: Deliver signed cloud job via Next.js
 E->>P: Lock and process outbox job
```

## Assessment evidence and estimate

Verified describes observed behavior in the stated environment. Implemented describes a mechanism lacking full live verification. Partial and blocked identify material evidence gaps. Each estimate uses the 30/25/15/15/15 rubric as a guide and reserves points for missing checks and evaluator demonstration, rather than claiming an official award.

| Assessment | Status | Evidence and limit | Est. /100 |
|---|---|---|---:|
| A01 Travel frontend | Verified | Four roles in CI and clean public sessions. Live evaluator demonstration pending. | 82 |
| A02 Booking APIs | Verified | HTTP concurrency and cancellation tests. Hosted search, hold and eligible refund verified. | 87 |
| A03 Reservation database | Verified | Seven migrations, 91 inventory nights, exclusion constraint and isolated Neon restore verified. | 86 |
| A04 Booking security | Verified | Origin rejection, JWT/session and ownership regressions. Public demo auth and invalid signature rejection observed. | 78 |
| A05 Python pricing | Verified | Decimal and boundary regressions. CI priced 100 typical 365-night cases in 0.0794 s on the runner. | 82 |
| A06 FastAPI search | Verified | Public ranked search via Express. CI ranked 1,000 sets of 100 properties in 0.1528 s. | 83 |
| A07 Consistency engine | Verified | DB/HTTP overlap and restart tests, real cloud expiry and duplicate Stripe events. Real-provider race coverage remains limited. | 85 |
| A08 Integrations | Partial | Real Preview Stripe checkout, decline, refund and inventory release. Local Open-Meteo and OpenStreetMap verified. Email capture only. Hosted geocoding pending. | 75 |
| A09 Docker stack | Verified | Six-service Compose runtime, private PostgreSQL/Redis and worker restart verified in CI. | 88 |
| A10 Git collaboration | Blocked | Protected PR, required green checks and auto-merge verified. Independent review, merge and release tag pending. | 65 |
| A11 CI/CD | Implemented | CI executed. Tracked CLI release gate, staged deployment, smoke checks and rollback prepared. Approved promotion/rollback execution pending. | 70 |
| A12 Reservation testing | Verified | Real database, Supertest, Python, React and browser checks in CI. Playwright 7 passed and 1 Stripe case skipped. Separate real Preview Stripe check passed. | 84 |
| A13 API documentation | Verified | Swagger rendering covered by CI and Postman collection supplied. Live evaluator review pending. | 75 |
| A14 Production deployment | Partial | Public HTTPS, production runtime, cloud queue expiry, structured logs and isolated restore verified. Current repair promotion, alert delivery and cloud architecture acceptance pending. | 67 |
| A15 Incident simulation | Verified | Five simulated incidents and regressions documented. Evaluator-introduced incident pending. | 76 |

**Conservative estimate: 1,183 / 1,500 (78.9%).** This is a self-estimate. Formal assessment and live demonstration remain outstanding.

## Operational evidence and submission limits

- Preview Stripe checkout and verified decline passed. A fresh successful test payment was cancelled under its eligible policy. Stripe reported the INR 6,500 refund succeeded, and PostgreSQL recorded CANCELLED, RELEASED and outbox DONE. No live charge. Sandbox expires December 8, 2026.
- Local geocoding returned Udaipur from Open-Meteo. The OpenStreetMap coordinate URL returned HTTP 200. The tested map repair provides a specific error and map fallback. Provider geocoding is disabled on the preserved Preview.
- Neon custom backup restored transactionally into an isolated database. Verified 25 tables, 7 migrations, 4 users, 91 inventory nights and a room-allocation exclusion constraint. The production runtime role cannot connect to the restore target. Archive and credential-bearing evidence are private.
- Both public readiness endpoints returned 200 with ready JSON. Cloud expiry changed an untouched hold to EXPIRED, its booking to CANCELLED, allocation to RELEASED and outbox to DONE. Vercel structured request/worker logs and the default alert rule were observed. Alert delivery and scheduled offsite backups remain unverified.
- Production is public but predates the latest map repair. Stripe’s production test endpoint exists and rejects invalid signatures. The current build reports Stripe unavailable. Use the verified Preview for sandbox payments. Production promotion requires genuine independent approval. External email remains unverified.

[Production readiness](https://tripsphere-psi.vercel.app/health/ready) · [Preview readiness](https://tripsphere-stripe-d074406-20261201.vercel.app/health/ready) · [Release runbook](RELEASE.md) · [Incident evidence](OPERATIONS.md) · [Video guide](VIDEO_GUIDE.md)
