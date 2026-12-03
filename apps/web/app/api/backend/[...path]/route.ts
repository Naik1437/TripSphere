import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
async function proxy(request:NextRequest,context:{params:Promise<{path:string[]}>}){
 const {path}=await context.params;const route=path.join('/');
 // Next's internal URL may use the bind hostname (e.g. localhost), not the browser's host.
 // Host is supplied by the HTTP server; never accept a client-supplied forwarded host as a fallback.
 const host=request.headers.get('host');
 const expectedOrigin=host?`${request.nextUrl.protocol}//${host}`:null;
 if(request.method!=='GET'&&(!expectedOrigin||request.headers.get('origin')!==expectedOrigin))return NextResponse.json({error:'Invalid origin'},{status:403});
 const target=(process.env.API_URL||'http://localhost:4111')+'/api/v1/'+path.map(encodeURIComponent).join('/')+request.nextUrl.search;
 const headers:Record<string,string>={'Content-Type':'application/json'};
 const access=request.cookies.get('ts_access')?.value;if(access)headers.Authorization='Bearer '+access;
 const key=request.headers.get('idempotency-key');if(key)headers['Idempotency-Key']=key;
 let body=request.method==='GET'?undefined:await request.text();
 if(route==='auth/refresh')body=JSON.stringify({refreshToken:request.cookies.get('ts_refresh')?.value||''});
 try{const upstream=await fetch(target,{method:request.method,headers,body,cache:'no-store',signal:AbortSignal.timeout(12000)});const text=await upstream.text();
 const response=new NextResponse(upstream.status===204?null:text,{status:upstream.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 if((route==='auth/login'||route==='auth/refresh')&&upstream.ok){const tokens=JSON.parse(text);const result=NextResponse.json({authenticated:true});const options={httpOnly:true,secure:process.env.COOKIE_SECURE!=='false'&&process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/'};result.cookies.set('ts_access',tokens.accessToken,{...options,maxAge:600});result.cookies.set('ts_refresh',tokens.refreshToken,{...options,maxAge:604800});return result;}
 if(route==='auth/logout'||(route==='auth/refresh'&&!upstream.ok)){response.cookies.delete('ts_access');response.cookies.delete('ts_refresh');}
 return response;
 }catch{return NextResponse.json({error:'Service unavailable. Please try again.'},{status:503});}
}
export const GET=proxy;export const POST=proxy;export const PUT=proxy;

