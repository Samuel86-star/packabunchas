import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGameArt} from '../art-assets.js';
import {resourceState} from '../resource-loading.js';
import {JOURNAL_ART_ASSETS} from '../journal-art.js';
import {makeRenderer} from '../render.js';
import {createGame} from '../controller.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {harness,loadRendererArt,createFixture,click} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';
const ready=()=>Object.fromEntries([...JOURNAL_ART_ASSETS.map(a=>[a.id,'ready']),['journal-font','ready'],['packing-font','ready'],['storybook-font','ready']]);

test('loading cannot falsely report ready before every required picture and font',()=>{
 assert.equal(resourceState({}).phase,'loading');
 const statuses=ready();assert.equal(resourceState(statuses).phase,'ready');
 statuses['journal-buddy-25']='loading';assert.equal(resourceState(statuses).phase,'loading');assert(resourceState(statuses).progress<1);
 statuses['journal-buddy-25']='failed';assert.deepEqual(resourceState(statuses).failed,['journal-buddy-25']);
});

test('timeout produces a retryable failure; retry only failed resources and ignores stale callbacks',()=>{
 const h=harness(),images=[],states=[];let delivered=0;
 const loader=loadGameArt({assets:[{id:'a',file:'a.png'},{id:'b',file:'b.png'}],createImage:()=>{const i={};images.push(i);return i;},resolve:f=>f,onAsset:()=>delivered++,onState:s=>states.push(s),setTimer:h.setTimer,clearTimer:h.clearTimer});
 const stale=images[1].onload;images[0].onload();h.advanceTimers(15000);
 assert.deepEqual(states.at(-1),{a:'ready',b:'failed'});loader.retry();assert.equal(images.length,3);
 stale();assert.equal(delivered,1);images[2].onload();assert.equal(delivered,2);assert.deepEqual(states.at(-1),{a:'ready',b:'ready'});
 loader.destroy();assert.equal(h.timers.size,0);
});

test('loading gates navigation and gestures, pauses challenge time, and retry preserves the puzzle',()=>{
 const h=harness(),renderer=makeRenderer(h.canvas,{catalog,touchOnly:true});loadRendererArt(renderer);
 const saved=freshSave(catalog),level=catalog.levels[6];for(let n=1;n<7;n++)saved.cleared[n]=true;
 saved.current=newAttempt(level);saved.reducedMotion=true;let stored=JSON.stringify(saved),retries=0;
 const game=createGame({renderer,catalog,storage:{getItem:()=>stored,setItem:(_,value)=>stored=value},platform:{now:h.now,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer,retryArt:()=>retries++}});
 try{
  game.action('continue');game.advanceTime(0);game.action('select:'+level.pieces.find(p=>!p.locked).id);game.advanceTime(1000);
  const before=game.getState(),saveBefore=stored;
  renderer.setArtStatus({...ready(),'journal-home-ui':'failed'});game.redraw();h.flushFrame();
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['retry-art']);
  game.action('home');game.keyDown({key:'r'});game.pointerDown({id:1,point:{x:200,y:600}});game.advanceTime(20000);
  assert.equal(game.getState().mode,'play');assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().challenge.remaining,before.challenge.remaining);assert.equal(stored,saveBefore);
  game.action('retry-art');assert.equal(retries,1);assert.equal(stored,saveBefore);
  renderer.setArtStatus(ready());game.redraw();h.flushFrame(0);assert.equal(game.getState().resources.phase,'ready');
  assert.equal(game.getState().challenge.remaining,before.challenge.remaining);
  game.advanceTime(1000);assert.equal(game.getState().challenge.remaining,before.challenge.remaining-1000);
 }finally{game.destroy();}
});

test('native first boot has only loading/retry controls until pictures complete, with no save reset',()=>{
 const {h,game}=createFixture({loadArt:false});
 try{
  assert.equal(game.getState().resources.phase,'loading');assert.deepEqual(game.getState().buttons,[]);
  const before=game.getState().progress;
  h.images.find(i=>i.src.endsWith('/home-ui.png')).onerror();for(const i of h.images)i.onload?.();h.flushFrame();
  assert.equal(game.getState().resources.phase,'failed');assert.deepEqual(game.getState().buttons.map(b=>b.id),['retry-art']);
  const count=h.images.length;click(h,game,'retry-art');assert.equal(h.images.length,count+1);
  assert.equal(game.getState().resources.phase,'loading');h.images.at(-1).onload();h.flushFrame();
  assert.equal(game.getState().resources.phase,'ready');assert(game.getState().buttons.some(b=>b.id==='home-continue'));assert.deepEqual(game.getState().progress,before);
 }finally{game.destroy();}
});

test('browser image decoding gates readiness and an old decode cannot publish after leaving',async()=>{
 const images=[],states=[],delivered=[],released=[];let finishDecode;
 const loader=loadGameArt({assets:[{id:'a',file:'a.png'},{id:'b',file:'b.png'}],initialIds:[],createImage:()=>{const image={decode:()=>new Promise(resolve=>{finishDecode=resolve;})};images.push(image);return image;},resolve:f=>f,onAsset:(id,image)=>delivered.push([id,image]),onState:s=>states.push(s),releaseImage:image=>released.push(image)});
 loader.enter(['a']);images[0].onload();await Promise.resolve();assert.equal(states.at(-1).a,'loading');
 loader.enter(['b']);finishDecode();await Promise.resolve();await Promise.resolve();assert.equal(delivered.length,0);assert.deepEqual(released,[images[0]]);
 loader.destroy();assert.equal(images[1].onload,null);
});

test('a late native image callback cannot resurrect a departed page, and shared current images are reused',()=>{
 const images=[],delivered=[],released=[];
 const loader=loadGameArt({assets:[{id:'a',file:'a.png'},{id:'b',file:'b.png'}],initialIds:[],createImage:()=>{const i={};images.push(i);return i;},resolve:f=>f,onAsset:(id,image)=>delivered.push([id,image]),releaseImage:i=>released.push(i)});
 loader.enter(['a','b']);const stale=images[0].onload;images[1].onload();loader.enter(['b']);stale();
 assert.deepEqual(delivered,[['b',images[1]]]);assert.deepEqual(released,[images[0]]);assert.equal(images.length,2);
 loader.enter(['b']);assert.equal(images.length,2);loader.enter(['a','b']);assert.equal(images.length,3);loader.destroy();assert.equal(released.length,3);
});
