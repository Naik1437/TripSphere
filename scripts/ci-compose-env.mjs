import {writeFileSync} from 'node:fs';
// Disposable CI fixtures only. No real provider credentials or paid services.
writeFileSync('.env',[
'POSTGRES_PASSWORD=synthetic-compose-owner',
'APP_DB_PASSWORD=synthetic-compose-runtime-password-11001-11001',
'DATABASE_URL=postgresql://tripsphere_app:synthetic-compose-runtime-password-11001-11001@postgres:5432/tripsphere',
'MIGRATION_DATABASE_URL=postgresql://tripsphere:synthetic-compose-owner@postgres:5432/tripsphere',
'JWT_SECRET=Synthetic-compose-only-secret-for-CI-11001-11001-11001-11001-11001-11001',
'SERVICE_SECRET=Synthetic-compose-only-internal-secret-11001-11001-11001-11001',
'SEED_PASSWORD=Synthetic-CI-only-password-11001',
'WEB_ORIGIN=http://127.0.0.1:3111',
'EMAIL_MODE=capture',
'DEMO_START_DATE=2026-12-08',
].join('\n')+'\n');
