import {test} from 'node:test';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
test('frontend manifests remain BOM-free for Next/Tailwind builds',()=>{for(const file of ['apps/web/package.json','apps/web/tsconfig.json']){const text=readFileSync(file,'utf8');assert.notEqual(text.charCodeAt(0),0xFEFF);assert.doesNotThrow(()=>JSON.parse(text));}});
