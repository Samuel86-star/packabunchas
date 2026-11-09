import test from 'node:test';
import assert from 'node:assert/strict';
import {level,seats,fresh,act,done,onSeat,solution,demonstration} from '../producer-lab/level.js';
import {move,rotate,validLayout} from '../core.js';

test('gather, shared turn and transfer reach both explicit seats using real core moves',()=>{
  const a=fresh();assert(!done(a));
  for(const step of solution){assert(act(a,step));assert(validLayout(level,a.placements));}
  assert(done(a));assert.deepEqual(a.placements,seats);
});
test('all four directly coupled phases fail: rotating harder cannot solve both seats',()=>{
  const a=fresh();for(let n=0;n<4;n++){assert(!done(a));assert(act(a,{type:'turn',index:0}));}
  assert.deepEqual(a.placements,level.initialPlacements);
  act(a,{type:'turn',index:0});assert(onSeat(a,'coral'));assert(!onSeat(a,'violet'));
});
test('heavy crew cannot rotate in hand or change orientation via a move; bag preserves orientation',()=>{
  const a=fresh();assert(!rotate(level,a,'coral'));assert(!move(level,a,'coral',{...a.placements.coral,r:1}));
  act(a,{type:'turn',index:0});assert(act(a,{type:'move',id:'coral',pose:null}));assert.equal(a.rotations.coral,1);
  assert(act(a,{type:'move',id:'coral',pose:seats.coral}));assert(onSeat(a,'coral'));
});
test('crossing the seam blocks both cabins atomically; undo restores all companion poses',()=>{
  const a=fresh();assert(act(a,{type:'move',id:'coral',pose:{x:2,y:1,r:0}}));const before=structuredClone(a);
  assert(!act(a,{type:'turn',index:0}));assert.deepEqual(a,before);
  assert(act(a,{type:'undo'}));assert.deepEqual(a.placements,level.initialPlacements);
});
test('demonstration includes a real failed prediction, undo, and a legal full solution',()=>{
  const a=fresh();for(const step of demonstration)assert(act(a,step.action));assert(done(a));
  for(let i=0;i<3;i++)assert(act(a,{type:'undo'}));assert.deepEqual(a.placements,level.initialPlacements);
});
