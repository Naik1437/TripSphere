// Isolated CI-only provider double. Never represents real Stripe credentials or network evidence.
import {readFileSync} from 'node:fs';
if(process.env.NODE_ENV!=='test'||!process.env.CONTRACT_RESPONSE_FILE)throw new Error('Test-only bootstrap');
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>String(url).startsWith('https://api.stripe.com/v1/payment_intents/')?new Response(readFileSync(process.env.CONTRACT_RESPONSE_FILE),{status:200,headers:{'Content-Type':'application/json'}}):realFetch(url,options);
await import('../services/api/server.mjs');
