import assert from 'node:assert/strict';
import {signPages} from './src/agent/sign_messenger.js';
const pages=signPages('Привет, я теперь общаюсь только табличками! !goToPlayer("copik4", 2)');
assert.ok(pages.length>0&&pages.length<=3);
for(const page of pages){assert.ok(page.split('\n').length<=4);for(const line of page.split('\n'))assert.ok([...line].length<=15);assert.ok(!page.includes('goToPlayer'));}
assert.deepEqual(signPages('!stop'),[]);
console.log('PASS: sign pages fit four short lines and omit commands');

