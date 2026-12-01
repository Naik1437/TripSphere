import {isStripeTestKey} from './stripe-key.mjs';
export async function requestJSON(url,options={},transport=fetch){let last;for(let attempt=0;attempt<3;attempt++){try{const response=await transport(url,{...options,signal:AbortSignal.timeout(5000)});if(!response.ok){const error=Object.assign(new Error('Provider request failed'),{status:response.status});if(response.status<500&&response.status!==429)throw Object.assign(error,{permanent:true});throw error;}return await response.json();}catch(e){last=e;if(e.permanent||attempt===2)throw e;await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)));}}throw last;}
export function integrationStatus(env){return {stripe:isStripeTestKey(env.STRIPE_SECRET_KEY)&&env.STRIPE_PUBLISHABLE_KEY?.startsWith('pk_test_')&&env.STRIPE_WEBHOOK_SECRET?'sandbox configured; runtime unverified':'unavailable — sandbox credentials required',geocoding:env.GEOCODING_ENABLED==='true'?'Open-Meteo educational/non-commercial; rate limited':'unavailable — explicit non-commercial activation required',email:env.EMAIL_MODE==='capture'?'MOCK local capture; no external email':env.EMAIL_MODE==='resend'&&env.RESEND_API_KEY&&env.EMAIL_FROM&&env.EMAIL_TEST_RECIPIENT?'Resend test recipient configured; delivery unverified':'unavailable — sender/key/test recipient required',inventory:'MOCK synthetic hotel inventory; local PostgreSQL authority'};}
export class GeocodingUnavailable extends Error {}

export async function geocode(name, redis, env = process.env, transport = fetch) {
 if (env.GEOCODING_ENABLED !== 'true') {
  throw new GeocodingUnavailable('Destination lookup is disabled in this environment.');
 }
 const key = 'tripsphere:geo:' + name.toLowerCase();
 const quotaKey = 'tripsphere:geocode:daily:' + new Date().toISOString().slice(0, 10);
 let count;
 try {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);
  count = await redis.incr(quotaKey);
  if (count === 1) await redis.expire(quotaKey, 86400);
 } catch {
  throw new GeocodingUnavailable('Destination lookup is temporarily unavailable.');
 }
 if (count > 50) throw Object.assign(new Error('Demonstration geocoding quota exhausted'), {status: 429});
 const params = new URLSearchParams({name, count: '5', language: 'en', format: 'json'});
 let result;
 try {
  const data = await requestJSON('https://geocoding-api.open-meteo.com/v1/search?' + params, {}, transport);
  result = {
   results: (data.results ?? []).map(({name, latitude, longitude}) => ({name, latitude, longitude})),
   attribution: 'Open-Meteo / GeoNames'
  };
 } catch {
  throw new GeocodingUnavailable('Open-Meteo destination lookup is temporarily unavailable.');
 }
 // The quota has already been recorded. A cache write failure does not invalidate the result.
 try { await redis.set(key, JSON.stringify(result), 'EX', 86400); } catch {}
 return result;
}
export async function sendNotification(row,redis,env=process.env,transport=fetch){if(env.EMAIL_MODE==='capture')return {state:'MOCK_CAPTURED',provider_id:null};if(env.EMAIL_MODE!=='resend'||!env.RESEND_API_KEY||!env.EMAIL_FROM||!env.EMAIL_TEST_RECIPIENT)throw new Error('Email credentials unavailable');const count=await redis.incr('tripsphere:email:daily:'+new Date().toISOString().slice(0,10));if(count===1)await redis.expire('tripsphere:email:daily:'+new Date().toISOString().slice(0,10),86400);if(count>20)throw new Error('Email demonstration cap reached');const result=await requestJSON('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':row.id},body:JSON.stringify({from:env.EMAIL_FROM,to:[env.EMAIL_TEST_RECIPIENT],subject:'TripSphere sandbox booking update',text:`Synthetic booking ${row.payload.reference}: ${row.payload.state}. No real travel reservation.`})},transport);if(!result.id)throw new Error('Email provider did not acknowledge');return {state:'ACCEPTED',provider_id:result.id};}

