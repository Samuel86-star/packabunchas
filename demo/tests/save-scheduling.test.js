import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {layout,makeRenderer} from '../render.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {harness,loadRendererArt} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

function session({elapsed=0,reduced=false}={}){
 const h=harness(),save=freshSave(catalog),level=catalog.levels[6];
 for(let id=1;id<7;id++)save.cleared[id]=true;
 save.current=newAttempt(level);save.current.challenge.elapsedMs=elapsed;save.current.challenge.started=elapsed>0;save.reducedMotion=reduced;
 let stored=JSON.stringify(save),insideFrame=false,phase='ready',writeFails=false;const writes=[],painted=[];
 const game=createGame({catalog,storage:{getItem:()=>stored,setItem:(_,value)=>{writes.push({insideFrame,save:JSON.parse(value)});if(writeFails)throw Error('storage full');stored=value;}},
  renderer:{getLayout:layout,getArtStatus:()=>({'journal-play-sky':'ready'}),getResourceState:()=>({phase}),draw:ui=>{painted.push({modal:ui.modal,remaining:ui.challenge?.remaining,warning:ui.saveWarning});return []; }},
  platform:{now:h.now,requestFrame:fn=>h.requestFrame(t=>{insideFrame=true;try{fn(t);}finally{insideFrame=false;}}),cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer}});
 h.flushFrame();game.action('continue');writes.length=0;
 return {h,game,writes,painted,saved:()=>JSON.parse(stored),failWrites:value=>writeFails=value,block:value=>{phase=value?'loading':'ready';game.redraw();}};
}

test('first challenge frame and periodic ticks persist outside RAF, coalescing the latest allowance',()=>{
 const f=session(),{h,game,writes}=f;
 try{
  h.flushFrame();assert(game.getState().challenge.started);assert.equal(writes.length,0,'first presented frame must not write synchronously');
  h.advanceTimers(0);assert.equal(writes.length,1);assert.equal(f.saved().current.challenge.started,true);
  writes.length=0;h.flushFrame(1100);h.flushFrame(1100);
  assert.equal(writes.length,0,'periodic ticks must not write in RAF');
  h.advanceTimers(0);assert.equal(writes.length,1,'one queued task saves the latest tick');
  assert.equal(f.saved().current.challenge.elapsedMs,2200);assert(writes.every(w=>!w.insideFrame));
 }finally{game.destroy();}
});

test('expiry presents the retry panel before saving and the failed attempt survives reload',()=>{
 const f=session({elapsed:119900}),{h,game,writes,painted}=f;
 try{
  h.flushFrame();h.advanceTimers(0);writes.length=0;
  h.flushFrame(200);
  assert.equal(game.getState().modal,'challenge-failed');assert.equal(painted.at(-1).modal,'challenge-failed');
  assert.equal(writes.length,0,'expiry must not bypass deferred persistence');
  h.advanceTimers(0);assert.equal(writes.length,1);assert.equal(f.saved().current.challenge.elapsedMs,120000);assert(writes.every(w=>!w.insideFrame));
 }finally{game.destroy();}
});

test('idle challenge wake paints before queuing storage, including expiry',()=>{
 const f=session({elapsed:119000,reduced:true}),{h,game,writes,painted}=f;
 try{
  h.flushFrame();h.advanceTimers(0);writes.length=0;
  h.advanceTimers(1000);assert.equal(game.getState().modal,'challenge-failed');
  assert.equal(writes.length,0,'idle wake must not save ahead of the requested frame');
  h.flushFrame(0);assert.equal(painted.at(-1).modal,'challenge-failed');assert.equal(writes.length,0);
  h.advanceTimers(0);assert.equal(writes.length,1);assert.equal(f.saved().current.challenge.elapsedMs,120000);
 }finally{game.destroy();}
});

test('background and destroy flush a pending ready save once and cancel the queued task',()=>{
 for(const lifecycle of ['hide','destroy']){
  const f=session(),{h,game,writes}=f;
  try{
   h.flushFrame();h.advanceTimers(0);writes.length=0;h.flushFrame(1100);
   if(lifecycle==='hide')game.setHidden(true);else game.destroy();
   assert.equal(f.saved().current.challenge.elapsedMs,1100);assert.equal(writes.length,1);
   h.advanceTimers(60000);assert.equal(writes.length,1,'no stale write after leaving');assert.equal(h.timers.size,0);
  }finally{if(lifecycle!=='destroy')game.destroy();}
 }
});

test('resource blocking holds a pending save until a ready frame',()=>{
 const f=session(),{h,game,writes}=f;
 try{
  h.flushFrame();h.advanceTimers(0);writes.length=0;h.flushFrame(1100);
  f.block(true);h.advanceTimers(0);assert.equal(writes.length,0);h.flushFrame(1000);assert.equal(writes.length,0);
  f.block(false);h.flushFrame(0);assert.equal(writes.length,0);h.advanceTimers(0);
  assert.equal(writes.length,1);assert.equal(f.saved().current.challenge.elapsedMs,1100);
 }finally{game.destroy();}
});


test('deferred write failures repaint a warning and the next checkpoint can recover',()=>{
 const f=session(),{h,game,writes,painted}=f;
 try{
  h.flushFrame();h.advanceTimers(0);writes.length=0;f.failWrites(true);
  h.flushFrame(1100);h.advanceTimers(0);assert.equal(writes.length,1);
  assert.match(game.getState().saveWarning,/保存暂不可用/);
  h.flushFrame(0);assert.match(painted.at(-1).warning,/保存暂不可用/);
  f.failWrites(false);h.flushFrame(1100);h.advanceTimers(0);h.flushFrame(0);
  assert.equal(f.saved().current.challenge.elapsedMs,2200);assert.equal(painted.at(-1).warning,'');
  assert(writes.every(w=>!w.insideFrame));
 }finally{game.destroy();}
});

test('automatic route handoff cannot bypass the RAF storage boundary',()=>{
 const h=harness(),renderer=makeRenderer(h.canvas,{catalog,touchOnly:true});loadRendererArt(renderer);
 const save=freshSave(catalog);for(let id=1;id<7;id++)save.cleared[id]=true;
 let stored=JSON.stringify(save),insideFrame=false;const writes=[];
 const game=createGame({catalog,renderer,storage:{getItem:()=>stored,setItem:(_,value)=>{writes.push(insideFrame);stored=value;}},platform:{now:h.now,requestFrame:fn=>h.requestFrame(t=>{insideFrame=true;try{fn(t);}finally{insideFrame=false;}}),cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer}});
 try{
  h.flushFrame();game.action('chapter');h.flushFrame();game.action('level:7');assert(game.getState().routeDeparture);
  writes.length=0;
  for(let i=0;i<15;i++)h.flushFrame(50);
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().pageTransition,null);assert.equal(writes.length,0);
  h.advanceTimers(0);assert.deepEqual(writes,[false]);assert.equal(JSON.parse(stored).current.levelId,7);
 }finally{game.destroy();}
});


test('background and destroy flush committed challenge time even while destination resources are blocked',()=>{
 for(const lifecycle of ['hide','destroy']){
  const f=session(),{h,game,writes}=f;
  try{
   h.flushFrame();h.advanceTimers(0);writes.length=0;h.flushFrame(1200);
   assert.equal(game.getState().challenge.remaining,118800);assert.equal(f.saved().current.challenge.elapsedMs,0);
   f.block(true);h.flushFrame(0);assert.equal(game.getState().resources.phase,'loading');
   if(lifecycle==='hide')game.setHidden(true);else game.destroy();
   assert.equal(f.saved().current.challenge.elapsedMs,1200);assert.equal(writes.length,1);assert(writes.every(w=>!w.insideFrame));
   h.advanceTimers(60000);assert.equal(writes.length,1);assert.equal(h.timers.size,0);
  }finally{if(lifecycle!=='destroy')game.destroy();}
 }
});
