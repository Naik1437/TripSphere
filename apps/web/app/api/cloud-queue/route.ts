import {handleCallback} from '@vercel/queue';
import {createHmac,timingSafeEqual} from 'node:crypto';
export const POST=handleCallback(async(message:unknown)=>{
 const envelope=message as {payload?:unknown;signature?:string};const secret=process.env.SERVICE_SECRET||'';
 if(secret.length<32||!envelope?.payload||typeof envelope.signature!=='string'||!/^[a-f0-9]{64}$/.test(envelope.signature))throw Error('Invalid queue envelope');
 const expected=createHmac('sha256',secret).update(JSON.stringify(envelope.payload)).digest();if(!timingSafeEqual(expected,Buffer.from(envelope.signature,'hex')))throw Error('Invalid queue signature');
 const response=await fetch(process.env.API_URL+'/internal/cloud-jobs',{method:'POST',headers:{'Content-Type':'application/json','X-Service-Secret':secret},body:JSON.stringify(envelope.payload),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('Cloud background processing failed');
},{retry:(_error,metadata)=>({afterSeconds:Math.min(300,2**Math.min(metadata.deliveryCount,8))})});
