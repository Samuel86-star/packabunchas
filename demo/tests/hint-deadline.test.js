import test from 'node:test';
import assert from 'node:assert/strict';
import {solve,findHint,newAttempt,complete} from '../core.js';
import {planLinked,nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';

const tiny=()=>({id:1,version:1,width:1,height:1,board:[[0,0]],pieces:[{id:'A',cells:[[0,0]],initialRotation:0}]});
test('expired deadlines reject even trivial and cached answers at the exact boundary',()=>{
 const l=tiny();
 for(const warm of [false,true]){
  if(warm)assert.equal(solve(l).status,'solved');
  const r=solve(l,{},150000,{deadline:10,now:()=>10});assert.equal(r.status,'timeout');assert.equal(r.nodes,0);
  assert.equal(findHint(l,{}, {deadline:10,now:()=>10}).status,'timeout');
  const a=newAttempt(l);assert.equal(planLinked(l,a,{deadline:10,now:()=>10}).status,'timeout');
  a.placements={A:{x:0,y:0,r:0}};assert.equal(nextLinkedHint(l,a,{deadline:10,now:()=>10}).status,'timeout');
 }
});
test('candidate construction stops on expiry and never caches an incomplete table',()=>{
 const l=tiny();let clock=0,reads=0;
 Object.defineProperty(l,'width',{get(){reads++;clock=10;return 1;},configurable:true});
 assert.equal(solve(l,{},150000,{deadline:10,now:()=>clock}).status,'timeout');assert(reads<=2,'stop enumerating promptly');
 Object.defineProperty(l,'width',{value:1});
 const retry=solve(l,{},150000,{deadline:10,now:()=>0});assert.equal(retry.status,'solved');assert(complete(l,retry.solution));
});
test('warm solver checks the clock within a search smaller than 256 nodes',()=>{
 const l=structuredClone(catalog.levels[11]);solve(l);let clock=0;
 const r=solve(l,{},150000,{deadline:5,now:()=>clock++});assert.equal(r.status,'timeout');assert(r.nodes<256);assert.equal(r.solution,undefined);
});
test('ordinary hints have a default deadline and share it with removal searches',()=>{
 const l={id:1,version:1,width:3,height:1,board:[[0,0],[1,0],[2,0]],pieces:[{id:'A',cells:[[0,0],[1,0]],initialRotation:0},{id:'B',cells:[[0,0]],initialRotation:0}]};
 const fixed={B:{x:1,y:0,r:0}},before=structuredClone(fixed);
 assert.equal(findHint(l,fixed,{deadline:0}).type,'remove');
 let calls=0;assert.equal(solve(l,fixed,150000,{deadline:10000,now:()=>++calls}).status,'unsolvable');
 let clock=0;assert.equal(findHint(l,fixed,{deadline:calls+1,now:()=>++clock}).status,'timeout');
 clock=0;assert.equal(findHint(tiny(),{},{now:()=>{clock+=500;return clock;}}).status,'timeout');
 assert.deepEqual(fixed,before);
});
test('linked cached goals and late plan assembly honor one deadline without mutating the attempt',()=>{
 const l=structuredClone(catalog.levels[30]),a=newAttempt(l),before=structuredClone(a);
 assert.equal(planLinked(l,a,{deadline:0}).status,'ready');
 let calls=0;assert.equal(planLinked(l,a,{deadline:100000,now:()=>++calls}).status,'ready');
 for(const cutoff of new Set([1,5,Math.max(1,calls-4),calls-1,calls])){
  let clock=0;const plan=planLinked(l,a,{deadline:cutoff,now:()=>++clock});
  assert.equal(plan.status,'timeout',`deadline at clock read ${cutoff}/${calls}`);assert.equal(plan.steps,undefined);assert.deepEqual(a,before);
 }
 const retry=planLinked(l,a,{deadline:0});assert.equal(retry.status,'ready');for(const s of retry.steps)assert(applyLinkedStep(l,a,s));assert(complete(l,a.placements));
});

test('linked first hint also enforces the deadline while formatting its result',()=>{
 const l=structuredClone(catalog.levels[30]),a=newAttempt(l);planLinked(l,a,{deadline:0});
 const rotations=a.rotations;let reads=0,expireAt=Infinity,clock=0;
 Object.defineProperty(a,'rotations',{get(){if(++reads===expireAt)clock=10;return rotations;}});
 assert.equal(nextLinkedHint(l,a,{deadline:10,now:()=>clock}).status,'ready');
 expireAt=reads;reads=0;
 assert.equal(nextLinkedHint(l,a,{deadline:10,now:()=>clock}).status,'timeout');
});

// Exercise the actual controller response, including persistence and retry.
import {createGame} from '../controller.js';
import {layout} from '../render.js';
import {freshSave} from '../storage.js';
import {harness} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';
for(const id of [1,31])test(`L${id} timeout leaves free assistance and progress intact, then permits retry`,t=>{
 const level=catalog.levels[id-1],save=freshSave(catalog),h=harness();
 for(let n=1;n<id;n++)save.cleared[n]=true;save.current=newAttempt(level);
 let stored=JSON.stringify(save);
 const game=createGame({catalog,storage:{getItem:()=>stored,setItem:(_,v)=>{stored=v;}},renderer:{getLayout:layout,draw:()=>[]},platform:{now:h.now,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer}});
 try{
  game.action('continue');const before=stored,placements=game.getState().pieces.map(p=>p.placed);let clock=0;
  t.mock.method(Date,'now',()=>{clock+=500;return clock;});game.action('hint');t.mock.restoreAll();
  assert.equal(game.getState().hintUsed,false);assert.equal(game.getState().assisted,false);assert.equal(game.getState().hint,null);assert.equal(game.getState().modal,null);
  assert.match(game.getState().notice,/暂/);assert.deepEqual(game.getState().pieces.map(p=>p.placed),placements);assert.equal(stored,before);
  game.action('hint');
  if(id===1){assert.equal(game.getState().modal,'hint');game.action('use-hint');}
  assert.equal(game.getState().hint.status,'ready');assert.equal(game.getState().hintUsed,true);assert.equal(game.getState().assisted,true);
 }finally{t.mock.restoreAll();game.destroy();}
});

test('a cold linked goal timing out inside its packing solver remains retryable',()=>{
 const l=structuredClone(catalog.levels[30]),a=newAttempt(l),before=structuredClone(a),width=l.width;let clock=0,reads=0;
 Object.defineProperty(l,'width',{get(){reads++;clock=10;return width;},configurable:true});
 assert.equal(planLinked(l,a,{deadline:10,now:()=>clock}).status,'timeout');assert(reads>0,'the nested solver reached candidate construction');assert.deepEqual(a,before);
 Object.defineProperty(l,'width',{value:width});
 const retry=planLinked(l,a,{deadline:0});assert.equal(retry.status,'ready');for(const step of retry.steps)assert(applyLinkedStep(l,a,step));assert(complete(l,a.placements));
});
