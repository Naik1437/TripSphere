// CI-only real database integrity verification; never targets an existing project.
import assert from 'node:assert/strict';import pg from 'pg';
const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();
try{assert.equal((await db.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n,5);assert.equal((await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n,4);assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid='room_allocations'::regclass AND contype='x'")).rows[0].n,1);assert.equal((await db.query("SELECT has_table_privilege('tripsphere_app','audit_events','UPDATE') AS allowed")).rows[0].allowed,false);console.log('Database foundation invariants passed');}finally{await db.end();}



