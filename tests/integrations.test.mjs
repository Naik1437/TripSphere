import {test} from 'node:test';import assert from 'node:assert/strict';
import {requestJSON,sendNotification,integrationStatus,geocode} from '../services/api/integrations.mjs';
const redis=()=>{const data=new Map();return {get:async k=>data.get(k),set:async(k,v)=>data.set(k,v),incr:async k=>{const n=Number(data.get(k)||0)+1;data.set(k,n);return n;},expire:async()=>1};};
test('provider transient failures retry; permanent client errors do not',async()=>{let calls=0;assert.deepEqual(await requestJSON('https://example.test',{},async()=>({ok:++calls===3,status:503,json:async()=>({ok:true})})),{ok:true});assert.equal(calls,3);calls=0;await assert.rejects(requestJSON('https://example.test',{},async()=>{calls++;return {ok:false,status:401};}));assert.equal(calls,1);});
test('missing integration credentials never produce external success',async()=>{await assert.rejects(sendNotification({id:'id',payload:{}},redis(),{}),/credentials/);assert.match(integrationStatus({}).stripe,/unavailable/);await assert.rejects(geocode('Udaipur',redis(),{}),/disabled/);});
test('local email capture is explicitly mocked and never calls provider',async()=>{assert.deepEqual(await sendNotification({id:'id',payload:{}},redis(),{EMAIL_MODE:'capture'},()=>{throw new Error('Must not call provider')}),{state:'MOCK_CAPTURED',provider_id:null});});
test('email sends stable idempotency key to configured test recipient only',async()=>{let request;const result=await sendNotification({id:'stable-job',payload:{reference:'demo',state:'CONFIRMED'}},redis(),{EMAIL_MODE:'resend',RESEND_API_KEY:'test',EMAIL_FROM:'sender@example.test',EMAIL_TEST_RECIPIENT:'verified@example.test'},async(url,options)=>{request=options;return {ok:true,json:async()=>({id:'provider-id'})};});assert.equal(result.state,'ACCEPTED');assert.equal(request.headers['Idempotency-Key'],'stable-job');assert.deepEqual(JSON.parse(request.body).to,['verified@example.test']);});
test('geocoding is cached and contains provider attribution',async()=>{let calls=0;const cache=redis(),transport=async()=>{calls++;return {ok:true,json:async()=>({results:[{name:'Test',latitude:1,longitude:2}]})};};await geocode('Test',cache,{GEOCODING_ENABLED:'true'},transport);const result=await geocode('Test',cache,{GEOCODING_ENABLED:'true'},transport);assert.equal(calls,1);assert.match(result.attribution,/GeoNames/);});
test('geocoding reports provider connectivity failures without exposing transport details',async()=>{
 let calls=0;
 await assert.rejects(geocode('Udaipur',redis(),{GEOCODING_ENABLED:'true'},async()=>{
  calls++;throw new Error('private transport detail');
 }),{message:'Open-Meteo destination lookup is temporarily unavailable.'});
 assert.equal(calls,3);
});
test('geocoding returns valid provider results when only the cache write fails',async()=>{
 const cache=redis();cache.set=async()=>{throw new Error('cache unavailable');};
 const results=[{name:'Udaipur',latitude:24.58584,longitude:73.71346}];
 assert.deepEqual((await geocode('Udaipur',cache,{GEOCODING_ENABLED:'true'},async()=>Response.json({results}))).results,results);
});

