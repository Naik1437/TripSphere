# TripSphere

Travel search, hotel inventory and reservations for an educational sandbox. [Public production](https://tripsphere-psi.vercel.app) · [Stripe sandbox Preview](https://tripsphere-stripe-d074406-20261201.vercel.app).

- [Professional submission dossier and all 15 dispositions](docs/public/SUBMISSION.md)
- [Step-by-step recording guide](docs/public/VIDEO_GUIDE.md)
- [Operations, incident RCA and regressions](docs/public/OPERATIONS.md)
- [Postman collection](docs/public/TripSphere.postman_collection.json)
- Repository: https://github.com/Naik1437/TripSphere
- Protected PR: https://github.com/Naik1437/TripSphere/pull/1
- Green CI: https://github.com/Naik1437/TripSphere/actions/runs/46710647523
- Tested application SHA: `ef34ff390fae1e037cb841c23bb3bea59d0dc476`

Baseline CI passed both runtime and containers jobs. Playwright recorded **7 passed, 1 Stripe case skipped**. Separate genuine Preview Stripe checkout, decline, eligible refund and signed callbacks passed. For verified deployment, evidence and release limits, see the dossier and [release runbook](docs/public/RELEASE.md).

## Safe local demonstration

Use the existing hosted instances for submission review or the Compose setup below for a local run. Check current RAM before building and keep unrelated Docker projects running.

Requires Git, Node 24+ for optional configuration, Docker Desktop and Compose. Containers supply runtime dependencies. Work from the repository root on the repair branch. To reproduce exact tested code, use SHA above in an isolated checkout, preserving current work.

### 1. Private configuration — fresh demo only

Do not overwrite an existing .env or change credentials for existing volumes. This PowerShell here-string creates random local secrets without printing them:

```powershell
@'
import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
if(fs.existsSync('.env')) throw new Error('Existing .env preserved; inspect privately.');
const owner=randomBytes(32).toString('hex'), runtime=randomBytes(32).toString('hex');
const start=new Date(); start.setUTCDate(start.getUTCDate()+7);
const values={POSTGRES_PASSWORD:owner,APP_DB_PASSWORD:runtime,
 DATABASE_URL:`postgresql://tripsphere_app:${runtime}@postgres:5432/tripsphere`,
 MIGRATION_DATABASE_URL:`postgresql://tripsphere:${owner}@postgres:5432/tripsphere`,
 JWT_SECRET:randomBytes(64).toString('hex'),SERVICE_SECRET:randomBytes(64).toString('hex'),
 SEED_PASSWORD:randomBytes(16).toString('hex'),WEB_ORIGIN:'http://localhost:3111',
 EMAIL_MODE:'capture',GEOCODING_ENABLED:'false',DEMO_START_DATE:start.toISOString().slice(0,10)};
let text=fs.readFileSync('.env.example','utf8');
for(const [key,value] of Object.entries(values)) text=text.replace(new RegExp('^'+key+'=.*$','m'),key+'='+value);
fs.writeFileSync('.env',text,{mode:0o600});
console.log('Private .env created; secrets not printed.');
'@ | node --input-type=module
```

Keep .env under your private Windows account; POSIX file mode is not a Windows ACL guarantee. Never share or record it. Stripe/Resend remain unconfigured. Capture mode is explicitly mocked and sends nothing externally. Do not reuse public CI fixture passwords.

### 2. Resource/port checks — before any startup

```powershell
$freeGiB=(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB
if($freeGiB -lt 2.5){throw 'Insufficient RAM; do not start TripSphere.'}
foreach($port in 3111,4111){
 if(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue){throw "Port $port occupied; preserve its owner."}
}
docker compose -p tripsphere config --quiet
if($LASTEXITCODE -ne 0){throw 'Fix configuration first.'}
```

Never display expanded Compose configuration during recording; it may expose secrets.

### 3. Sequential build and additive startup

Run each command only after the preceding command succeeds:

```powershell
$env:COMPOSE_PARALLEL_LIMIT='1'
docker compose -p tripsphere build api
docker compose -p tripsphere build python
docker compose -p tripsphere build web
docker compose -p tripsphere build migrate
docker compose -p tripsphere build worker
docker compose -p tripsphere up -d --wait --wait-timeout 90 postgres redis
docker compose -p tripsphere run --rm migrate
docker compose -p tripsphere run --rm migrate node services/api/configure-runtime.mjs
docker compose -p tripsphere run --rm migrate node services/api/demo.mjs
docker compose -p tripsphere run --rm migrate node services/api/demo.mjs
docker compose -p tripsphere up -d --no-build --wait --wait-timeout 120 api python worker web
docker compose -p tripsphere ps
Invoke-RestMethod http://localhost:4111/health/ready
Invoke-RestMethod http://localhost:3111/health/ready
```

Build the distinct worker image too. Migration-owner and runtime credentials differ. The seed is additive and does not change existing account password hashes. An old volume requires its original private configuration; regenerating SEED_PASSWORD does not reset those users. No volume deletion/reset is part of this procedure. project.ps1 offers equivalent scoped automation where local script execution is permitted; direct commands require no execution-policy change.

### 4. Local application URLs

| Surface | URL / check |
|---|---|
| Application and all four portals | http://localhost:3111 |
| REST API | http://localhost:4111/api/v1 |
| Swagger UI | http://localhost:4111/docs |
| OpenAPI | http://localhost:4111/openapi.json |
| API readiness | http://localhost:4111/health/ready |
| Frontend readiness | http://localhost:3111/health/ready |
| Internal Python | `docker compose -p tripsphere exec -T python python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8111/health/ready').status)"` |
| Redis | `docker compose -p tripsphere exec -T redis redis-cli ping` |
| Worker heartbeat | `docker compose -p tripsphere exec -T redis redis-cli get tripsphere:worker:heartbeat` |

PostgreSQL, Redis and Python intentionally have no host application URL/port binding. Portals share the frontend URL; navigation uses the authenticated server role. Use **localhost exactly**, unless WEB_ORIGIN was deliberately changed before startup. Strict Origin and Host validation remains enabled. HTTPS deployment must enable Secure cookies; the local override is only for loopback HTTP.

### 5. Synthetic accounts and safe password retrieval

| Role | Email |
|---|---|
| Traveler | traveler@example.test |
| Property manager | property_manager@example.test |
| Booking support | booking_support@example.test |
| Platform administrator | administrator@example.test |

For accounts first created by this seed, the password is private SEED_PASSWORD at creation. Open .env in a private editor, find that value, sign in while recording is paused, then close the editor. Never print it in terminal output, commit it, paste it into a PR or expose it in screenshots. If unavailable, recover the original private configuration; no credential is invented here.

Search Udaipur with two guests and dates inside the 90-night window beginning DEMO_START_DATE. Compare double/family rooms. Support lookup fixture: `77777777-7777-4777-8777-777777777778` (synthetic cancelled booking). Without real sandbox keys, show payment unavailable rather than fake confirmation. Hotel inventory is explicitly synthetic; local captured email is MOCK_CAPTURED.

### 6. Stop only TripSphere

```powershell
docker compose -p tripsphere stop
```

This retains volumes. Never use global prune, down -v, WSL shutdown, destructive resets or unrelated-project stops. PeopleCore is untouched.

## Evidence and remaining gates

The login repair was proved by 403/no cookies from browser Origin/Host versus Next's normalized internal URL. Configured WEB_ORIGIN plus matching Host corrected it; green CI saw 200 and cookie names without logging tokens. JWTs/refresh tokens stay in HttpOnly SameSite cookies.

HTTP payment tests use an explicitly local transport double; a separate real Preview Stripe flow and local Open-Meteo lookup passed. External email delivery remains unverified. Recorded benchmark workloads measured 0.0794 s pricing and 0.1528 s ranking, not service SLAs. One initial one-day diagnostic artifact was recorded; do not assume availability after retention expires. Further uploads are quota-gated.

Remaining gates include independent review, production promotion and end-to-end Stripe verification, external email, alert delivery, and evaluator acceptance of the cloud worker substitution. Assessment source and detailed local evidence remain private.
