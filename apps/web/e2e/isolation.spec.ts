import {test,expect} from '@playwright/test';
test.skip(!process.env.E2E_BASE_URL||!process.env.E2E_PASSWORD,'Requires isolated running services');
test('manager cannot read admin users or mutate an unassigned property',async({page})=>{await page.goto('/');await page.getByLabel('Email',{exact:true}).fill('property_manager@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.E2E_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('button',{name:'Sign out'})).toBeVisible();const users=await page.request.get('/api/backend/admin/users');expect(users.status()).toBe(403);const write=await page.request.put('/api/backend/properties/11111111-1111-4111-8111-111111111112/inventory',{headers:{Origin:process.env.E2E_BASE_URL!},data:{room_id:'33333333-3333-4333-8333-333333333333',night:'2026-12-08',is_open:false}});expect(write.status()).toBe(403);});

test('browser proxy rejects missing and cross-origin mutations',async({request})=>{
 const path='/api/backend/auth/login';
 const cross=await request.post(path,{headers:{Origin:'https://untrusted.example'},data:{}});
 expect(cross.status()).toBe(403);
 expect(await cross.json()).toMatchObject({error:'Invalid origin'});
 const missing=await request.post(path,{data:{}});
 expect(missing.status()).toBe(403);
 expect(await missing.json()).toMatchObject({error:'Invalid origin'});
});
