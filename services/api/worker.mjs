import {processOutbox} from './process-outbox.mjs';
import {isStripeTestKey} from './stripe-key.mjs';
import {recordNotificationResult} from './notification-state.mjs';
import {sendNotification} from './integrations.mjs';
import {Queue,Worker} from 'bullmq';
import Redis from 'ioredis';
import pg from 'pg';
import {transaction} from './domain.mjs';
import {expireHold} from './core.mjs';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2});
const connection=new Redis(process.env.REDIS_URL,{maxRetriesPerRequest:null});
const queue=new Queue('tripsphere-core',{connection});
const worker=new Worker('tripsphere-core',job=>processOutbox(pool,connection,job.data.id),{connection,concurrency:1});
let busy=false;
async function dispatch(){if(busy)return;busy=true;try{await connection.set('tripsphere:worker:heartbeat',Date.now(),'EX',30);for(const row of (await pool.query("SELECT id FROM outbox_jobs WHERE state='PENDING' AND due_at<=clock_timestamp() ORDER BY due_at LIMIT 100")).rows){const prior=await queue.getJob(row.id);if(prior&&await prior.getState()==='failed')await prior.remove();await queue.add('outbox',{id:row.id},{jobId:row.id,attempts:5,backoff:{type:'exponential',delay:1000},removeOnComplete:{age:86400},removeOnFail:false});}for(const h of (await pool.query("SELECT id FROM holds WHERE state='HELD' AND expires_at<=clock_timestamp() ORDER BY expires_at LIMIT 100")).rows)await transaction(pool,db=>expireHold(db,h.id));}catch{console.error(JSON.stringify({event:'dispatch_failed'}));}finally{busy=false;}}
const heartbeat=setInterval(dispatch,5000);dispatch();
worker.on('failed',(job)=>console.error(JSON.stringify({event:'job_failed',id:job?.id})));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,async()=>{clearInterval(heartbeat);await worker.close();await queue.close();connection.disconnect();await pool.end();});


