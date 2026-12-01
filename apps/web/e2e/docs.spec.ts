import {test,expect} from '@playwright/test';
test.skip(!process.env.E2E_BASE_URL,'Requires runtime');
test('Swagger UI renders and loads its specification',async({page})=>{await page.goto((process.env.API_URL||'http://127.0.0.1:4111')+'/docs');await expect(page.locator('.swagger-ui .info .title')).toContainText('TripSphere API');await expect(page.locator('.opblock-summary-path').filter({hasText:'/api/v1/holds'})).toBeVisible();});
