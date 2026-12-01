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
const worker=new Worker('tripsphere-core',async job=>{const row=(await pool.query('SELECT * FROM outbox_jobs WHERE id=$1',[job.data.id])).rows[0];if(!row||row.state==='DONE')return;try{if(row.kind==='expire')await transaction(pool,db=>expireHold(db,row.payload.hold_id));else if(row.kind==='email'){const result=await sendNotification(row,connection);await recordNotificationResult(pool,row.id,result);}else if(row.kind==='refund'){if(!isStripeTestKey(process.env.STRIPE_SECRET_KEY))throw new Error('Sandbox unavailable');const response=await fetch('https://api.stripe.com/v1/refunds',{method:'POST',headers:{Authorization:'Bearer '+process.env.STRIPE_SECRET_KEY,'Content-Type':'application/x-www-form-urlencoded','Idempotency-Key':row.payload.operation_key},body:new URLSearchParams({payment_intent:row.payload.payment_id,amount:row.payload.amount_minor}),signal:AbortSignal.timeout(5000)});if(!response.ok)throw new Error('Refund failed');const refund=await response.json();if(refund.status!=='succeeded')throw new Error('Refund pending');await transaction(pool,async db=>{await db.query("UPDATE refunds SET state='SUCCEEDED',provider_id=$2 WHERE id=$1",[row.payload.refund_id,refund.id]);await db.query("UPDATE reservations SET state='CANCELLED' WHERE id=(SELECT p.reservation_id FROM payments p JOIN refunds r ON r.payment_id=p.id WHERE r.id=$1) AND state='REFUND_PENDING'",[row.payload.refund_id]);});}else throw new Error('Unknown job');await pool.query("UPDATE outbox_jobs SET state='DONE',last_error=NULL WHERE id=$1",[row.id]);}catch(e){await pool.query("UPDATE outbox_jobs SET attempts=attempts+1,last_error='Processing failed',state=CASE WHEN attempts>=4 THEN 'FAILED' ELSE 'PENDING' END WHERE id=$1",[row.id]);if(row.kind==='email')await pool.query("UPDATE notifications SET state=CASE WHEN (SELECT state FROM outbox_jobs WHERE id=$1)='FAILED' THEN 'FAILED' ELSE 'PENDING' END WHERE outbox_id=$1",[row.id]);throw e;}},{connection,concurrency:1});
let busy=false;
async function dispatch(){if(busy)return;busy=true;try{await connection.set('tripsphere:worker:heartbeat',Date.now(),'EX',30);for(const row of (await pool.query("SELECT id FROM outbox_jobs WHERE state='PENDING' AND due_at<=clock_timestamp() ORDER BY due_at LIMIT 100")).rows){const prior=await queue.getJob(row.id);if(prior&&await prior.getState()==='failed')await prior.remove();await queue.add('outbox',{id:row.id},{jobId:row.id,attempts:5,backoff:{type:'exponential',delay:1000},removeOnComplete:{age:86400},removeOnFail:false});}for(const h of (await pool.query("SELECT id FROM holds WHERE state='HELD' AND expires_at<=clock_timestamp() ORDER BY expires_at LIMIT 100")).rows)await transaction(pool,db=>expireHold(db,h.id));}catch{console.error(JSON.stringify({event:'dispatch_failed'}));}finally{busy=false;}}
const heartbeat=setInterval(dispatch,5000);dispatch();
worker.on('failed',(job)=>console.error(JSON.stringify({event:'job_failed',id:job?.id})));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,async()=>{clearInterval(heartbeat);await worker.close();await queue.close();connection.disconnect();await pool.end();});


