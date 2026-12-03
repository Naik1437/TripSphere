import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchCloud,runCloudJob} from '../services/api/cloud-execution.mjs';
process.env.SERVICE_SECRET='Synthetic-test-signing-secret-32-characters';
test('cloud expiry uses a delayed durable message; publication failure leaves SQL pending',async()=>{
 const now=Date.now(),id='11111111-1111-4111-8111-111111111111',sent=[],updates=[];
 const pool={async query(sql,args){if(sql.startsWith('SELECT id'))return {rows:[{id,attempts:0,due_at:new Date(now+600000)}]};if(sql.includes('RETURNING value'))return {rows:[{value:'1'}]};updates.push({sql,args});return {rows:[]};}};
 await dispatchCloud(pool,async(topic,data,options)=>sent.push({topic,data,options}),now);
 assert.equal(sent[1].options.delaySeconds,600);assert.equal(sent[1].data.payload.id,id);assert.match(sent[1].data.signature,/^[a-f0-9]{64}$/);assert.equal(updates.length,1);
 updates.length=0;await assert.rejects(dispatchCloud(pool,async(_t,data)=>{if(data.payload.kind==='job')throw Error('queue outage');},now));assert.equal(updates.length,0);
});
test('cloud callback rejects untrusted message shape before DB access',async()=>{
 await assert.rejects(runCloudJob({connect(){throw Error('must not connect');}},null,{kind:'job',id:'untrusted'}));
});
