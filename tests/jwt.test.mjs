import {test} from 'node:test';import assert from 'node:assert/strict';import jwt from 'jsonwebtoken';
const secret='synthetic-test-only-'.repeat(5);
const options={algorithms:['HS256'],issuer:'tripsphere',audience:'tripsphere-api'};
test('JWT issuer audience signature and expiry cannot be bypassed',()=>{const sign=(extra={})=>jwt.sign({sid:'test'},secret,{algorithm:'HS256',issuer:'tripsphere',audience:'tripsphere-api',expiresIn:'10m',...extra});assert.equal(jwt.verify(sign(),secret,options).sid,'test');assert.throws(()=>jwt.verify(sign({audience:'other'}),secret,options));assert.throws(()=>jwt.verify(sign({issuer:'other'}),secret,options));assert.throws(()=>jwt.verify(sign({expiresIn:-1}),secret,options));assert.throws(()=>jwt.verify(sign(),secret+'wrong',options));});
