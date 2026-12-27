import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {dressConsole} from './console.mjs';
const raw=await readFile(new URL('../site/console/index.html',import.meta.url),'utf8');
const full={ethicsCommittee:'KEPK <A>',protocolNumber:'P-1',dataController:'C',contact:'x@y.z'};
test('an incomplete study never claims an approval',()=>{
 for(const s of [{},{...full,protocolNumber:' '}]){const {html,ready}=dressConsole(raw,s);assert.equal(ready,false);assert.match(html,/Training and demonstration only/);assert.doesNotMatch(html,/Conducted under the approval/);assert.doesNotMatch(html,/KEPK/);}
});
test('a complete study fills all four fields, escaped',()=>{
 const {html,ready}=dressConsole(raw,full);assert.equal(ready,true);assert.match(html,/KEPK &lt;A&gt;/);assert.match(html,/x@y\.z/);assert.doesNotMatch(html,/data-fill>|class="demo-note"/);
});
test('the console script itself is untouched',()=>{
 const js=h=>h.slice(h.indexOf('<script>'));assert.equal(js(dressConsole(raw,{}).html),js(raw));
});
