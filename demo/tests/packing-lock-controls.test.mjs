// Document-art regression: these checks never exercise player storage or input.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewScenes} from './packing-review-scenes.mjs';
import {controls} from './packing-art-components.mjs';
const data=await reviewScenes();
const R=Object.fromEntries(data.records.map(r=>[r.key,r]));
test('art lock entrances follow question capability, not gears',()=>{
 for(const r of data.records){
  const html=controls(r),count=(html.match(/data-control="lock-/g)||[]).length;
  assert.equal(count,r.level.clutch?(r.level.cabins?.length??1):0,r.key);
 }
 for(const key of ['four-pocket','linked-before','linked-preview','linked-after','linked-cancel']){
  const html=controls(R[key]);
  assert.equal((html.match(/data-control="turn-/g)||[]).length,2,key);
  assert.equal((html.match(/class="cabin-label"/g)||[]).length,2,key);
  assert(!/class="craft (open|closed)"/.test(html),key);
 }
});
test('P36 preview keeps source, commit matches projection, cancel keeps history',()=>{
 assert.deepEqual(R['linked-preview'].state,R['linked-before'].state);
 assert.deepEqual(R['linked-preview'].preview.state,R['linked-after'].state);
 assert.deepEqual(R['linked-after'].state.cabinTurns,[1,3]);
 assert.deepEqual(R['linked-cancel'].state,R['linked-before'].state);
});
test('P37 open, held, switch-side and release retain their two lock entrances',()=>{
 for(const [key,held] of [['hint-lock',null],['held-before',0],['held-after',0],['switch-hold',1],['release-hold',null]]){
  const r=R[key],html=controls(r);assert.equal(r.state.heldCabin,held);
  assert.equal((html.match(/class="craft closed"/g)||[]).length,held===null?0:1,key);
  assert.equal((html.match(/class="craft open"/g)||[]).length,held===null?2:1,key);
 }
 assert.deepEqual(R['held-before'].state.placements.A,R['held-after'].state.placements.A);
 assert.deepEqual(R['switch-hold'].state.placements,R['release-hold'].state.placements);
});
