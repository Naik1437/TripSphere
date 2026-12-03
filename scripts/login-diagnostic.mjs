const base=process.env.E2E_BASE_URL;
if(!base)throw new Error('E2E_BASE_URL required');
const response=await fetch(base+'/api/backend/auth/login',{method:'POST',headers:{Origin:new URL(base).origin,'Content-Type':'application/json'},body:JSON.stringify({email:'traveler@example.test',password:process.env.SEED_PASSWORD})});
const body=await response.json();const cookies=response.headers.getSetCookie();console.log(JSON.stringify({event:'bff_login_diagnostic',status:response.status,body:response.ok?{authenticated:body.authenticated}:body,cookieNames:cookies.map(c=>c.split('=')[0])}));
if(response.ok){const identity=await fetch(base+'/api/backend/me',{headers:{Cookie:cookies.map(c=>c.split(';')[0]).join('; ')}});console.log(JSON.stringify({event:'bff_identity_diagnostic',status:identity.status,role:(await identity.json()).role}));}
