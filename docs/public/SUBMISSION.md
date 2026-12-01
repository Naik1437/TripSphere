# TripSphere submission dossier

Travel search, hotel inventory and reservations platform. Educational demonstration using synthetic identities and hotel inventory. This dossier describes the tested implementation and its limitations; it is not a claim of production deployment or complete assessment approval.

## Submission identifiers

| Item | Evidence |
|---|---|
| Repository | https://github.com/Naik1437/TripSphere |
| Protected repair PR | https://github.com/Naik1437/TripSphere/pull/1 |
| Tested code SHA | `8f079845dd310e5b4f5475a07b106dde59a72b53` |
| Executed green CI | https://github.com/Naik1437/TripSphere/actions/runs/46565520864 |
| Passing jobs | runtime; containers |
| Counted test suites | 23 passed, 0 failed, 1 credential-gated Stripe browser test skipped |
| Deployment | Not deployed; no verified public application URL |
| Review | Required independent GitHub approval; user-reported Claude audit does not supply that approval |

The counted total comprises 6 database regressions, 1 origin test, 5 React component tests, 2 live auth/worker tests, 1 Supertest smoke test, 1 HTTP core scenario and 7 Playwright workflows. Backup/restore, builds, service/network/restart checks and benchmarks also passed but are not added to that test count. Earlier unit-suite counts are not added again. Documentation-only commits after the tested SHA must be distinguished from the tested application revision.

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

Express owns authoritative mutations. FastAPI computes prices/ranking from validated inputs; it does not independently own inventory. PostgreSQL holds business truth; Redis caches/dispatches jobs. Durable outbox records allow pending work to be reconstructed. A single Compose stack contains frontend, API, Python, PostgreSQL, Redis and a persistent worker. Production configuration adds a Caddy reverse proxy, but that configuration has not been deployed.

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
 PAYMENTS ||--o{ PROVIDER_EVENTS : reconciles
 RESERVATIONS ||--o{ NOTIFICATIONS : reports
 OUTBOX_JOBS ||--o| NOTIFICATIONS : dispatches
```

Five versioned migrations define keys, constraints, session revocation, rate/policy snapshots, idempotency records, audit history and durable jobs. Restricted runtime credentials differ from the migration owner; audit edits/deletes and schema changes are denied to the application role. The additive seed can be rerun without resetting previous data. Synthetic fixtures include two room categories, assigned/unassigned properties and a clearly synthetic cancelled booking; no fake confirmed payment is seeded.

Holds run in PostgreSQL transactions. Room rows are locked in deterministic order, stale holds are released, every night is checked, and a room/date-range exclusion constraint rejects overlapping active allocations. Half-open `[check-in, check-out)` dates allow adjacent stays. Creation atomically records reservation, guests, allocation, idempotent result and expiry outbox job. Redis locks are not the correctness boundary.

Confirmation requires provider-verified sandbox success matching amount/currency and an unexpired active hold; signed callback duplicates are deduplicated. Failure or expiry cannot leave a confirmed booking. Late/mismatched success enters review/compensation. Cancellation releases inventory once and records a refund job; provider-pending refunds are not called successful. Bounded transaction retries handle deadlocks. The worker's periodic expiry sweep and persistent outbox cover missed dispatch/restart scenarios.

Money uses integer minor units in PostgreSQL/API and Python Decimal with explicit rounding. Seasonal and occupancy adjustments precede discounts, nightly half-up rounding and taxes. Cancellation uses a versioned policy and timezone-aware cutoff. Current currency handling assumes two decimal places; check-in cutoff currently uses local midnight. Ranking is deterministic availability-descending, minimum base-price-ascending and stable ID. These limitations are explicit rather than generalized currency/check-in support claims.

## Security and integration boundaries

Passwords are salted and scrypt-hashed. Access JWTs have issuer/audience/algorithm/expiry checks plus live database session revocation; refresh tokens are hashed, rotated and revocable. The browser gateway uses HttpOnly SameSite cookies and requires Origin and Host to match configured WEB_ORIGIN. Login errors are visible. Resource ownership/property membership is enforced server-side. Input validation, parameterized SQL, login throttling, safe errors, security headers and request IDs are implemented.

The repaired login defect was demonstrated as HTTP 403 with no cookies: Next normalized the internal URL to localhost while browser Origin/Host used 127.0.0.1. Configuration-based validation fixed it without accepting arbitrary origins or forwarded headers. Green CI observed HTTP 200 and both cookie names without logging token values.

Stripe Elements/PaymentIntent and signed callback code exists. Actual external Stripe browser verification is skipped without credentials. HTTP provider-contract tests use an explicitly local transport double and are not real provider evidence. Resend defaults disabled; local capture is labeled MOCK_CAPTURED and sends no email. Real sender/key/test-recipient delivery is unverified. Hotel inventory is an explicitly permitted synthetic local mock/API adapter. Geocoding is optional, cached/capped non-commercial Open-Meteo use; external access has not been evidenced. Provider idempotency retention and delayed manual replay remain operational concerns.

## Testing, CI/CD and recovery

Green CI executed real PostgreSQL overlap/expiry/duplicate/mismatch/rollback/outage regressions; HTTP-level races and callback/cancellation checks; four-role login/session/authorization; React and origin tests; browser role workflows; Swagger rendering; measured pricing/ranking; full Docker runtime; private PostgreSQL/Redis networking; and worker restart recovery. Independent approval and public cloud smoke tests are separate, unsatisfied release gates.

Measured on the recorded CI runner: 100 × 365-night pricing calculations took 0.0613 seconds; 1,000 × 100-property ranking runs took 0.108 seconds, with correctness assertions. These are workload-specific measurements, not service SLAs. Isolated pg_dump/restore count checks passed. Offsite encrypted backup scheduling and external alerting are not proven.

Five controlled incident drills cover competing bookings, stale inventory, payment mismatch, cancellation transaction failure and provider outage. Reproduction, causal conditions, protections and regression files are mapped in [OPERATIONS.md](OPERATIONS.md). They are synthetic drills, not invented historic production incidents.

Main requires the runtime and containers checks and an independent approving review, with administrator enforcement and no force pushes/deletion. No merge, release approval or deployment has been fabricated. An initial one-day diagnostic artifact was created; later uploads are gated because the token cannot read free storage quota. Do not assume that artifact remains available after retention expires. Private retained logs and CI logs provide the durable submission references.

## All 15 assessment dispositions

Statuses below describe isolated CI scope, not complete rubric awards or live evaluator sign-off. Every assessment also has shared documentation/demonstration and review obligations. No marks are awarded here.

| Assessment | Status | Actual evidence and remaining limitation |
|---|---|---|
| A01 Travel frontend | VERIFIED LOCAL | Four-role/browser paths and component tests passed in CI; complete live evaluator/visual demonstration remains pending. |
| A02 Booking APIs | VERIFIED LOCAL | Real HTTP reservation races, cancellation and refund consistency; payment transport in these tests is an explicit double. |
| A03 Reservation database | VERIFIED LOCAL | Five migrations, repeat seeds, constraints and isolated restore passed; cloud operation unverified. |
| A04 Booking security | VERIFIED LOCAL | JWT/session, origin, roles and cross-property checks passed; not a comprehensive penetration-test claim. |
| A05 Python pricing | VERIFIED LOCAL | Decimal correctness/boundary evidence and measured benchmark; two-decimal currency/local-midnight assumptions remain. |
| A06 FastAPI search | VERIFIED LOCAL | Express-to-Python search/quote paths and measured ranking; ranking is documented deterministic logic. |
| A07 Consistency engine | VERIFIED LOCAL | Overlap, expiry/restart, failed/duplicate payment-contract and cancellation protections passed. Real-provider races remain unverified. |
| A08 Integrations | BLOCKED | Mock inventory/capture and adapter contracts labeled; real Stripe/email/geocoding evidence unavailable. |
| A09 Docker stack | VERIFIED LOCAL | Complete six-service Compose runtime, private data networking and worker restart passed in CI. |
| A10 Git collaboration | BLOCKED | Feature branch, PR and protection exist; genuine approving review and final release/tag remain pending. |
| A11 CI/CD | BLOCKED | Actual runtime/containers checks green; independent release approval and production deployment remain unavailable. |
| A12 Reservation testing | VERIFIED LOCAL | Recorded real-DB/HTTP/browser tests passed; credential-gated real Stripe test skipped. |
| A13 API documentation | VERIFIED LOCAL | Swagger UI/spec rendering and Postman collection prepared; full evaluator contract review remains pending. |
| A14 Production deployment | BLOCKED | No authenticated verified free capacity, public HTTPS URL, deployed SHA or cloud operations proof. |
| A15 Incident simulation | VERIFIED LOCAL | Five controlled drills/regressions executed; live evaluator-introduced incident remains a separate review task. |

“VERIFIED LOCAL” here includes isolated GitHub-runner execution and never means VERIFIED DEPLOYED. Confidential original assessment inputs and the detailed matrix/checkpoint remain local and excluded from the public repository.

## Deployment and submission limitations

The previously selected architecture is a genuinely free-eligible OCI VM running the complete Compose stack with Caddy, internal database/Redis networks and persistent workers. Actual account eligibility/capacity, DNS and SSH access are unverified; no OCI authentication is available to this workflow. No new cloud research or provisioning is necessary for this dossier. A static demo, CI runner or frontend-only URL is not substituted for full-stack hosting.

Outstanding submission gates: real external provider evidence; authenticated ₹0 full-stack hosting/public HTTPS/deployed revision; independent GitHub and release approval; offsite backup schedule/alerts; final recording and live technical review. The project is ready for evidence-supported review, not a 100%-complete or deployed submission claim. See [VIDEO_GUIDE.md](VIDEO_GUIDE.md) and the repository README for safe reproduction.
