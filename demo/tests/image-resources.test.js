import test from 'node:test';
import assert from 'node:assert/strict';
import {createResources} from '../phase-one/resources.js';
const manifest={a:{src:'a.png',width:10,height:20},b:{src:'b.png',width:30,height:40},c:{src:'c.png',width:1,height:1}};
function fixture(){const pending=[],released=[],states=[];const resources=createResources({manifest,load:item=>new Promise((resolve,reject)=>pending.push({item,resolve,reject})),release:image=>released.push(image),onChange:s=>states.push(s)});return {resources,pending,released,states};}
test('only the current demand resides; shared images survive, returning reloads',async()=>{
 const f=fixture(),a={width:10,height:20},b={width:30,height:40};
 const first=f.resources.enter(['a','b']);assert.equal(f.pending.length,2);f.pending[0].resolve(a);f.pending[1].resolve(b);assert.deepEqual(await first,{ok:true});
 assert.equal(f.resources.status().decodedRGBABytes,5600);
 assert.deepEqual(await f.resources.enter(['b']),{ok:true});assert.deepEqual(f.released,[a]);assert.equal(f.resources.get('a'),undefined);assert.equal(f.resources.get('b'),b);
 const back=f.resources.enter(['a','b']);assert.equal(f.pending.length,3);f.pending[2].resolve({width:10,height:20});await back;
 f.resources.destroy();assert.equal(f.released.length,3);assert.equal(f.resources.status().residentCount,0);f.resources.destroy();assert.equal(f.released.length,3);
});
test('late stale requests release their image without publishing, including same id re-entry',async()=>{
 const f=fixture(),old=f.resources.enter(['a']),next=f.resources.enter(['b']),back=f.resources.enter(['a']);
 const lateA={tag:'old-a'},lateB={tag:'b'},current={tag:'new-a'};
 f.pending[2].resolve(current);assert.deepEqual(await back,{ok:true});const count=f.states.length;
 f.pending[0].resolve(lateA);f.pending[1].resolve(lateB);
 assert.equal((await old).stale,true);assert.equal((await next).stale,true);assert.equal(f.resources.get('a'),current);assert.equal(f.states.length,count);assert.deepEqual(f.released,[lateA,lateB]);
});
test('failure is local, retry reuses success, repeated enter does not load twice',async()=>{
 const f=fixture(),first=f.resources.enter(['a','b']),same=f.resources.enter(['a','b']);assert.equal(f.pending.length,2);
 f.pending[0].resolve({tag:'a'});f.pending[1].reject(Error('offline'));assert.equal((await first).ok,false);assert.equal((await same).ok,false);
 assert.deepEqual(f.resources.status().failed,['b']);const retry=f.resources.retry();assert.equal(f.pending.length,3);assert.equal(f.pending[2].item.id,'b');f.pending[2].resolve({tag:'b'});assert.equal((await retry).ok,true);
});
test('destroy releases pending late images and never emits late changes',async()=>{
 const f=fixture(),first=f.resources.enter(['a']);f.resources.destroy();const count=f.states.length,image={tag:'late'};f.pending[0].resolve(image);
 assert.equal((await first).stale,true);assert.deepEqual(f.released,[image]);assert.equal(f.states.length,count);assert.equal((await f.resources.retry()).stale,true);
});
test('unknown demand cannot evict an existing page and synchronous loader errors are retryable',async()=>{
 let fail=true;const r=createResources({manifest,load:()=>{if(fail)throw Error('failed');return {tag:'loaded'};}});
 assert.equal((await r.enter(['a'])).ok,false);assert.equal((await r.enter(['unknown'])).ok,false);assert.deepEqual(r.status().ids,['a']);fail=false;assert.equal((await r.retry()).ok,true);
});
