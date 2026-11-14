import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {boot,progressStorage,SAVE,wait} from './runtime-acceptance.test.mjs';

const require=createRequire(import.meta.url);
const {SIGNAL_LEVELS,SIGNAL_HINTS}=require('./preview/dist/phase-one/signal-levels.js');
const {createSignalGame}=require('./preview/dist/phase-one/signal.js');
const {selectHint,readProblem}=require('./preview/presentation.js');
const BASELINE=['signal:01','signal:02','signal:03','signal:04'];

test('contextual hints cover every level and follow the actual S03 groups',()=>{
 for(const level of SIGNAL_LEVELS){
  const rules=createSignalGame(level.id),game={level,rules};
  for(const phase of ['observe','relation']){
   assert.ok(Array.from(SIGNAL_HINTS[level.localId][phase]).length<=15,level.id);
   assert.ok(selectHint(game,rules.create(),phase).copy,level.id);
  }
 }
 const rules=createSignalGame('signal:03'),game={level:rules.level,rules},start=rules.create();
 assert.equal(selectHint(game,start,'observe').copy,'先接一张，对齐两对图案');
 const split=rules.level.counterexamples[0].actions.reduce((state,action)=>rules.reduce(state,action).state,start);
 assert.equal(selectHint(game,split,'relation').copy,'组内接缝都对\n七张还要连成一组。');
 assert.equal(readProblem(game,split).copy,'还有 2 组没接通');
 const three=[{type:'place',id:'G',x:30,y:30},{type:'read'}].reduce((state,action)=>rules.reduce(state,action).state,split);
 assert.equal(selectHint(game,three,'relation').copy,'组内接缝都对\n七张还要连成一组。');
 assert.equal(readProblem(game,three).copy,'还有 3 组没接通');
});

test('panning preserves a hint target, while moving or returning it uses current-board guidance',()=>{
 const rules=createSignalGame('signal:04'),game={level:rules.level,rules},start=rules.create();
 assert.equal(selectHint(game,start,'observe').card,'A');
 const panned=rules.reduce(start,{type:'pan',dx:30,dy:0}).state;
 assert.deepEqual(selectHint(game,panned,'observe'),selectHint(game,start,'observe'));
 for(const action of [{type:'place',id:'A',x:20,y:20},{type:'return',id:'A'}])assert.notEqual(selectHint(game,rules.reduce(start,action).state,'observe').card,'A');
});

test('native touch progresses through S01-S04 and opens S05 at three viewport sizes',async()=>{
 for(const [width,height]of [[320,568],[390,844],[430,932]]){
  const h=await boot({width,height});
  assert.deepEqual(h.state().data.ids.slice(0,4),BASELINE);assert.equal(h.state().data.ids.length,22);
  for(const [index,level]of SIGNAL_LEVELS.filter(level=>BASELINE.includes(level.id)).entries()){
   await h.open(level.id);
   if(index===0)assert.equal(h.state().session.state.camera.x,width===320?-8:-7,'the opening chain is centered in each paper');
   assert.equal(h.state().painted.board.grid.w,width===320?280:366);
   assert.equal(h.state().painted.board.grid.h,width===320?254:width===390?365:453);
   for(const action of level.witness){
    await h.act(action);
    if(index===0&&action.type==='place')assert.equal(h.state().ui.guide?.node,['five','six','seven'][Object.keys(h.state().session.state.poses).length-5]);
   }
   await wait(1000);assert.equal(h.state().view,'result');assert.equal(h.state().data.pendingResult.id,level.id);
   assert.equal(h.state().data.pendingResult.independent,index!==0);
   h.tap('result-exit');assert.equal(h.state().view,'route');
  }
  assert.equal(Object.keys(h.state().data.cleared).length,4);
  if(width===320){await h.open('signal:05');assert.equal(h.state().currentGame.id,'signal:05');assert.ok(h.copy.some(line=>line.includes('S05')));}
  h.runtime.destroy();
 }
});

test('the route list paginates so every level stays reachable on 320 by 568',async()=>{
 const h=await boot();assert.equal(h.state().data.ids.length,22);
 assert.deepEqual(h.state().painted.hits.map(hit=>hit.id),['signal:01','route-next']);
 const seen=new Set();
 for(let page=0;page<6;page++){
  const before=h.copy.length;if(page>0)h.tap('route-next');
  for(const match of h.copy.slice(before).join('|').matchAll(/S\d\d/g))seen.add(match[0]);
 }
 assert.equal(seen.size,22);assert.ok(h.copy.some(line=>line.includes('6 / 6')));assert.ok(h.copy.some(line=>line.includes('待开启')));
 h.runtime.destroy();
});

test('the last level hands over its own letter and returns to the route',async()=>{
 const storage=new Map([[SAVE,readFileSync(new URL('../../demo/tests/fixtures/signal-preview-s22-ready.json',import.meta.url),'utf8')]]);
 const h=await boot({storage});await h.open('signal:22');
 const level=SIGNAL_LEVELS.find(item=>item.id==='signal:22');for(const action of level.witness)await h.act(action);
 await wait(1000);assert.equal(h.state().view,'result');assert.equal(h.state().data.pendingResult.id,'signal:22');assert.ok(h.copy.includes('终章来信'));
 h.tap('result-exit');assert.equal(h.state().view,'route');assert.equal(h.state().data.pendingResult,null);h.runtime.destroy();
});

test('an old four-level save upgrades in place and continues into S05',async()=>{
 const storage=new Map([[SAVE,readFileSync(new URL('../../demo/tests/fixtures/signal-preview-v1-s04-collected.json',import.meta.url),'utf8')]]);
 const h=await boot({storage});assert.equal(h.state().data.ids.length,22);assert.equal(h.state().view,'route');
 assert.equal(h.state().data.cleared['signal:04'],true);assert.equal(h.state().data.cleared['signal:05'],undefined);
 await h.open('signal:05');assert.equal(h.state().currentGame.id,'signal:05');h.runtime.destroy();
});

test('a late level verifies a concrete step and records how long it took',async()=>{
 const storage=new Map([[SAVE,readFileSync(new URL('../../demo/tests/fixtures/signal-preview-s22-ready.json',import.meta.url),'utf8')]]);
 const h=await boot({storage});await h.open('signal:22');
 const level=SIGNAL_LEVELS.find(item=>item.id==='signal:22');
 for(const action of level.witness.filter(item=>item.type==='place').slice(0,6))await h.act(action);
 assert.equal(Object.keys(h.state().session.state.poses).length,6);h.tap('hint');await wait(175);
 const started=performance.now();h.tap('hint-more');
 for(let i=0;i<200&&h.state().ui.offer.status==='eligible';i++)await wait(5);
 const elapsed=performance.now()-started;console.log(`S22 concrete step: ${h.state().ui.offer.status} in ${Math.round(elapsed)}ms`);
 assert.ok(['available','relation','timeout'].includes(h.state().ui.offer.status));assert.ok(elapsed<30000);
 if(h.state().ui.offer.status==='available'){h.tap('hint-more');assert.equal(h.state().ui.hint,'step');assert.ok(h.state().session.signalHint.receipt);}
 else assert.equal(h.state().session.signalHint?.receipt,undefined);
 h.runtime.destroy();
});

test('first-guide misses, cancelled drops, blank pans and hint dismissal remain recoverable',async()=>{
 const h=await boot();await h.open('signal:01');assert.equal(h.state().ui.guide.node,'first');
 assert.equal(h.drop('E',0,8)?.valid,false);assert.equal(h.state().ui.feedback.copy,'这里会重叠\n换个空位再放');
 const before=h.state().session;h.drop('E',0,0,{end:{x:19,y:100}});assert.equal(h.state().ui.feedback.copy,'超出纸面了\n拖回纸面再放');assert.deepEqual(h.state().session,before);
 h.drop('E',6,10,{cancel:true});assert.equal(h.state().session.state.poses.E,undefined);
 const disconnected=h.drop('E',6,10);assert.equal(disconnected?.valid,true,JSON.stringify(disconnected));
 assert.equal(h.state().painted.board.placementNote.copy,'还没接上，拖卡贴边');
 assert.equal(h.state().painted.board.placementNote.id,'E');
 assert.equal(Object.keys(h.state().session.state.poses).length,5);
 const card=h.select('E').card;h.emit('TouchStart',{x:card.x+card.w/2,y:card.y+card.h/2});
 assert.equal(h.state().painted.board.placementNote,undefined);h.listeners.get('TouchCancel')();
 assert.deepEqual(h.state().session.state.poses.E,{x:6,y:10,r:0});
 h.drop('E',0,12);assert.equal(h.state().ui.guide.node,'five');
 h.tap('hint');await wait(175);const camera=h.state().session.state.camera;h.panBy(1,0);
 assert.equal(h.state().ui.hint,'observe');assert.notDeepEqual(h.state().session.state.camera,camera);
 h.drop('F',0,15);assert.equal(h.state().ui.hint,'observe');h.tapAt({x:290,y:120});assert.equal(h.state().ui.hint,null);h.runtime.destroy();
});

test('S01 concrete-step timeout, retry and cleared replay keep their native-clock semantics',async()=>{
 const hostPerformance=globalThis.performance;let jumpMs=0;
 const sandbox={wx:{getPerformance:()=>({now:()=>Math.round((hostPerformance.now()+jumpMs)*1000)}),createCanvas:()=>({})},require:()=>({createPreview:async()=>{}})};
 runInNewContext(readFileSync(new URL('./preview/game.js',import.meta.url),'utf8'),sandbox);globalThis.performance=sandbox.performance;
 let h;
 try{
  h=await boot();await h.open('signal:01');h.drop('E',0,12);h.drop('F',0,15);h.tap('hint');await wait(175);h.tap('hint-more');jumpMs+=600;
  for(let i=0;i<100&&h.state().ui.offer.status==='eligible';i++)await wait(5);
  assert.equal(h.state().ui.offer.status,'timeout');assert.ok(h.copy.includes('刚才没算出来'));assert.equal(h.state().session.signalHint.receipt,undefined);
  h.tap('hint-more');for(let i=0;i<100&&h.state().ui.offer.status==='eligible';i++)await wait(5);
  assert.equal(h.state().ui.offer.status,'available');assert.ok(h.copy.includes('看一步'));
  h.drop('G',0,18);h.tap('read');await wait(1000);h.tap('result-exit');await h.open('signal:01');
  h.drop('E',0,12);h.drop('F',0,15);h.tap('hint');await wait(175);h.tap('hint-more');
  assert.equal(h.state().ui.offer.status,'relation');assert.ok(!h.state().painted.hits.some(hit=>hit.id==='hint-more'));
 }finally{h?.runtime.destroy();globalThis.performance=hostPerformance;}
});

test('pity deduplication and a local hint receipt survive the quiet exit path',async()=>{
 let failing=false;const h=await boot({fail:key=>failing&&!key.endsWith('.guide')&&!key.endsWith('.preferences')});await h.open('signal:01');
 h.drop('E',0,12);h.drop('F',0,15);
 for(const x of [3,4,5,6,7]){h.drop('G',x,15);h.tap('read');await wait(1000);}
 h.tap('read');await wait(1000);assert.equal(h.state().session.signalHint.failures.length,5);
 h.tap('hint');await wait(175);h.tap('hint-more');for(let i=0;i<100&&h.state().ui.offer.status==='eligible';i++)await wait(10);
 assert.equal(h.state().ui.offer.status,'available');assert.equal(h.state().ui.offer.notify,true);h.tap('hint-more');assert.equal(h.state().ui.hint,'step');assert.ok(h.state().session.signalHint.receipt);
 h.tap('hint-close');failing=true;h.tap('back');assert.equal(h.state().view,'route');assert.equal(h.state().saveIssue,null);
 assert.ok(!h.copy.some(row=>/保存尚未确认|重试保存|这次排布还没存好/.test(row)));await h.open('signal:01');assert.equal(h.state().currentGame.id,'signal:01');h.runtime.destroy();
});

test('write failures keep play, replay restoration and exit in memory without save copy',async()=>{
 let failing=false;const h=await boot({fail:key=>failing&&!key.endsWith('.guide')&&!key.endsWith('.preferences')});await h.open('signal:01');h.drop('E',0,12);
 failing=true;h.drop('F',0,15);assert.deepEqual(h.state().session.state.poses.F,{x:0,y:15,r:0});assert.equal(h.state().saveIssue,null);
 const before=h.state().session;h.tap('menu');h.tap('reset');assert.equal(Object.keys(h.state().session.state.poses).length,4);h.tap('restore');assert.deepEqual(h.state().session,before);
 h.tap('back');assert.equal(h.state().view,'route');assert.ok(!h.copy.some(row=>/保存|存档|重试/.test(row)));h.runtime.destroy();
});

test('menu music, sound and reduced-motion preferences drive the live host',async()=>{
 const h=await boot({audio:true});await h.open('signal:01');
 assert.ok(h.audioPlayers.some(player=>player.src==='assets/audio/quiet-orbit.mp3'&&player.plays>0),'music starts after the first real touch');
 h.tap('menu');h.tap('toggle-music');assert.ok(h.audioPlayers.every(player=>player.paused),'music preference pauses current voices');
 h.tap('toggle-sound');h.tap('toggle-motion');assert.deepEqual(h.state().ui.preferences,{music:false,sound:false,reducedMotion:true});
 h.runtime.destroy();
});

test('an uncollected result resumes the same record and acknowledges only once',async()=>{
 const h=await boot();await h.open('signal:01');h.drop('E',0,12);h.drop('F',0,15);h.drop('G',0,18);h.tap('read');await wait(1000);
 const pending=h.state().data.pendingResult;h.runtime.destroy();
 const resumed=await boot({storage:h.storage});assert.equal(resumed.state().view,'result');assert.deepEqual(resumed.state().data.pendingResult,pending);assert.equal(Object.keys(resumed.state().data.cleared).length,1);
 resumed.tap('result-exit');assert.equal(resumed.state().view,'route');assert.equal(resumed.state().data.pendingResult,null);assert.equal(Object.keys(resumed.state().data.cleared).length,1);resumed.runtime.destroy();
});
