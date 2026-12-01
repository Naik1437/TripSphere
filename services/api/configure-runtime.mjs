import pg from 'pg';
if(!process.env.APP_DB_PASSWORD||process.env.APP_DB_PASSWORD.length<32||/CHANGE_ME|REPLACE/.test(process.env.APP_DB_PASSWORD))throw new Error('Configure APP_DB_PASSWORD (32+ chars)');
const db=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});await db.connect();try{await db.query('ALTER ROLE tripsphere_app LOGIN PASSWORD '+pg.escapeLiteral(process.env.APP_DB_PASSWORD));}finally{await db.end();}
