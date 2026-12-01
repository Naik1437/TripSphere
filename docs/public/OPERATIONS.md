# Operations and recovery

Use only verified free VM capacity and an existing/free authorized hostname. The production Compose override adds Caddy HTTPS and removes API/web host ports; database/Redis/Python remain internal. This is configuration, not a verified cloud deployment. Do not enable billing, trials, paid CI runners or paid storage. Standard public GitHub Linux CI is the current verification host, not the application server.

Local prerequisite: enough free RAM; never stop unrelated containers. project.ps1 scopes all container actions to tripsphere. Apply migrations and additive synthetic seed twice. Use distinct environment files/project names/volumes for staging versus production. Runtime database role must be tripsphere_app, not the migration owner. Set secure cookies for HTTPS.

Backup: use `docker compose -p tripsphere exec -T postgres pg_dump -U tripsphere -Fc tripsphere` to an access-restricted private file. Restore only into a newly created tripsphere_restore database and compare user/property/reservation counts; never restore over production. CI performs a disposable backup/restore proof. Backups must never enter GitHub/public artifacts; encrypt before off-host retention. No backup schedule or cloud storage has been proven yet.

Release: feature branch and PR; required runtime check; genuine independent booking/migration review and release approval. The owner cannot provide their own independent approval. CODEOWNERS is routing, not evidence. Deploy only the passed reviewed SHA, record deployed SHA and rollback reference. No production release is enabled until free capacity, credentials and actual reviewer approval are available.

Health: API /health/live and /health/ready, Python health, web health, Redis PING, worker key tripsphere:worker:heartbeat and outbox state/attempts. /docs renders local Swagger assets; /openapi.json provides the contract. Logs use request IDs and avoid request bodies/tokens. Inspect failed outbox rows; admin retries retain stable provider operation keys. Investigate provider acknowledgement before retries outside provider idempotency retention windows.

## Five isolated incident drills

These are controlled synthetic tests, not claims of historic production incidents. Actual execution and pass/fail are recorded in CI.

| Drill | Root cause represented | Protection / regression | Evidence |
|---|---|---|---|
| Double booking | Competing overlapping room allocations | PostgreSQL exclusion constraint rejects loser; adjacent dates succeed | tests/core-db.test.mjs concurrent test |
| Stale inventory | Expiry job delayed/restarted | Idempotent DB expiry and periodic sweep release holds | core DB expiry test; tests/runtime.mjs worker sweep |
| Payment mismatch | Provider amount does not match quote | No confirmation, release and durable refund compensation | core DB mismatch test |
| Cancellation failure | Fault after inventory release within transaction | Rollback preserves active allocation | core DB cancellation failure test |
| Provider outage | Three network failures | Bounded retry; pending booking remains pending | core DB provider outage test |

Run only against disposable tripsphere_test. Tests create/drop unique core_test_* schemas there, never previous-project databases. Repairs target the stated invariant; collect failing output and regression pass before reporting recovery. Runtime cloud alerts, offsite backup scheduling and independent release approval remain operational dependencies.
