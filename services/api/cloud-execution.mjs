import {send} from '@vercel/queue';
import {z} from 'zod';
import {processOutbox} from './process-outbox.mjs';
import {createHmac} from 'node:crypto';
export function signCloudMessage(payload,secret=process.env.SERVICE_SECRET){if(!secret||secret.length<32)throw Error('Cloud signing secret unavailable');return {payload,signature:createHmac('sha256',secret).update(JSON.stringify(payload)).digest('hex')};}
export function cloudStore(pool){return {
 on(){},disconnect(){},async ping(){await pool.query('SELECT 1');return 'PONG';},
 async get(key){return (await pool.query('SELECT value FROM cloud_kv WHERE key=$1 AND (expires_at IS NULL OR expires_at>clock_timestamp())',[key])).rows[0]?.value??null;},
 async set(key,value,mode,seconds){await pool.query("INSERT INTO cloud_kv VALUES($1,$2,CASE WHEN $3::int IS NULL THEN NULL ELSE clock_timestamp()+$3*interval '1 second' END) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,expires_at=EXCLUDED.expires_at",[key,String(value),mode==='EX'?seconds:null]);return 'OK';},
 async incr(key){return Number((await pool.query("INSERT INTO cloud_kv VALUES($1,'1',NULL) ON CONFLICT(key) DO UPDATE SET value=CASE WHEN cloud_kv.expires_at<=clock_timestamp() THEN '1' ELSE (cloud_kv.value::bigint+1)::text END RETURNING value",[key])).rows[0].value);},
 async expire(key,seconds){await pool.query("UPDATE cloud_kv SET expires_at=clock_timestamp()+$2*interval '1 second' WHERE key=$1",[key,seconds]);}
};}
export async function dispatchCloud(pool,publish=send,now=Date.now()){
 const store=cloudStore(pool),month=new Date(now).toISOString().slice(0,7);
 // A single bounded recovery message per minute; no laptop or slow cron dependency.
 await publish('tripsphere-outbox',signCloudMessage({kind:'reconcile'}),{delaySeconds:60,retentionSeconds:604800,idempotencyKey:'reconcile-'+Math.floor(now/60000)});
 const rows=(await pool.query("SELECT id,attempts,due_at FROM outbox_jobs WHERE state='PENDING' AND (cloud_published_at IS NULL OR cloud_published_at<clock_timestamp()-interval '5 minutes') ORDER BY due_at LIMIT 10")).rows;
 for(const row of rows){if(await store.incr('cloud:publish:'+month)>10000)throw Error('Cloud demonstration publication cap reached');await publish('tripsphere-outbox',signCloudMessage({kind:'job',id:row.id}),{delaySeconds:Math.max(0,Math.ceil((new Date(row.due_at).getTime()-now)/1000)),retentionSeconds:604800,idempotencyKey:row.id+'-'+row.attempts+'-'+Math.floor(now/3600000)});await pool.query('UPDATE outbox_jobs SET cloud_published_at=clock_timestamp() WHERE id=$1',[row.id]);}
}
export async function runCloudJob(pool,store,input){
 const message=z.discriminatedUnion('kind',[z.object({kind:z.literal('reconcile')}),z.object({kind:z.literal('job'),id:z.uuid()})]).parse(input);
 if(message.kind==='reconcile'){await dispatchCloud(pool);return;}
 const client=await pool.connect();let locked=false;
 try{locked=(await client.query('SELECT pg_try_advisory_lock(hashtextextended($1,0)) AS locked',[message.id])).rows[0].locked;if(!locked)throw Error('Job busy');const row=(await client.query('SELECT state,due_at FROM outbox_jobs WHERE id=$1',[message.id])).rows[0];if(!row||['DONE','FAILED'].includes(row.state))return;if(new Date(row.due_at).getTime()>Date.now())throw Error('Job not due');await processOutbox(pool,store,message.id);}finally{if(locked)await client.query('SELECT pg_advisory_unlock(hashtextextended($1,0))',[message.id]);client.release();}
 await dispatchCloud(pool);
}
