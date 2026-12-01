import {test} from 'node:test';import assert from 'node:assert/strict';
import {searchSchema,loginSchema,amount} from '../lib/contracts.ts';
test('search accepts valid stay and rejects reverse dates and excessive guests',()=>{const valid={destination:'Udaipur',check_in:'2026-12-08',check_out:'2026-12-10',guests:2};assert.ok(searchSchema.safeParse(valid).success);assert.ok(!searchSchema.safeParse({...valid,check_out:'2026-12-07'}).success);assert.ok(!searchSchema.safeParse({...valid,guests:21}).success);assert.ok(!searchSchema.safeParse({...valid,check_in:'2026-02-30'}).success);});
test('login validates credentials without accepting a client-selected role',()=>{assert.ok(!loginSchema.safeParse({email:'bad',password:'short'}).success);const data=loginSchema.parse({email:'traveler@example.test',password:'synthetic-password',role:'administrator'});assert.equal(data.role,undefined);});
test('INR display formats minor-unit prices',()=>{assert.match(amount('650000','INR'),/6,500/);});
