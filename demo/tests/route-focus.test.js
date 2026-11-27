import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createFixture,click,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
function fixture({reduced=false,id=6}={}){
 const save=saveForLevel(catalog.levels[id-1]);save.reducedMotion=reduced;
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createFixture({seed});
 click(f.h,f.game,'home-route');f.game.advanceTime(1200);return {...f,seed};
}
test('current route target focuses for 550ms, uses scrolled button center and commits once',()=>{
 const {h,game,seed}=fixture();
 try{
  const r=game.getState().route,p={x:195,y:(r.top+r.bottom)/2};
  touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchMove',{x:p.x,y:p.y-12});touchPoint(h,game,'TouchEnd',{x:p.x,y:p.y-12});h.flushFrame();
  const b=game.getState().buttons.find(b=>b.id==='level-6'),before=seed.get(SAVE_KEY);
  click(h,game,'level-6',1,{settleRoute:false});let s=game.getState();
  assert.equal(s.mode,'chapter');assert.equal(seed.get(SAVE_KEY),before);
  assert.deepEqual(s.routeDeparture.focus,{x:b.x+b.w/2,y:b.y+b.h/2});assert.equal(s.buttons.length,0);
  // Extra taps and attempted drag must not alter the destination or the scroll.
  const scroll=s.route.offset;
  for(let i=0;i<3;i++){touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchMove',{x:p.x,y:p.y-60});touchPoint(h,game,'TouchEnd',p);}
  game.advanceTime(549-s.routeDeparture.elapsed);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().route.offset,scroll);
  game.advanceTime(1);s=game.getState();assert.equal(s.mode,'play');assert.equal(s.level.id,6);assert.equal(s.routeDeparture,null);assert.equal(s.pageTransition.duration,180);
  game.advanceTime(180);assert.equal(game.getState().pageTransition,null);assert.equal(JSON.parse(seed.get(SAVE_KEY)).current.levelId,6);
 }finally{game.destroy();}
});
test('background and resize cancel the focus without an accidental delayed entry',()=>{
 for(const event of ['Hide','WindowResize']){
  const {h,game}=fixture();try{
   click(h,game,'level-6',1,{settleRoute:false});game.advanceTime(200);h.trigger(event);
   if(event==='Hide')h.trigger('Show');game.advanceTime(1000);
   assert.equal(game.getState().routeDeparture,null);assert.equal(game.getState().mode,'chapter');
   click(h,game,'level-6');assert.equal(game.getState().mode,'play');
  }finally{game.destroy();}
 }
});
test('reduced motion starts directly and locked nodes stay inert',()=>{
 const {h,game}=fixture({reduced:true});try{
  const state=game.getState(),locked=state.route.points.find(point=>point.id===7);
  assert.equal(locked.state,'locked');assert(!state.buttons.some(button=>button.id==='level-7'));
  touchPoint(h,game,'TouchStart',{x:locked.x,y:locked.y});touchPoint(h,game,'TouchEnd',{x:locked.x,y:locked.y});
  assert.equal(game.getState().mode,'chapter');
  click(h,game,'level-6',1,{settleRoute:false});assert.equal(game.getState().mode,'play');assert.equal(game.getState().routeDeparture,null);
 }finally{game.destroy();}
});

test('route fade snapshots before handoff, reuses the same surface and releases on cancel/end',async()=>{
 const {makeRenderer}=await import('../render.js');
 const {createGame}=await import('../controller.js');
 const {PRODUCTION_CAMPAIGN:catalog}=await import('../production-campaign.js');
 const {harness,loadRendererArt}=await import('../../spikes/wechat-minigame/tests/runtime-harness.mjs');
 const h=harness(),surfaces=[];
 const renderer=makeRenderer(h.canvas,{catalog,touchOnly:true,createSurface:()=>{const f=harness();surfaces.push(f);return f.canvas;}});
 loadRendererArt(renderer);const save=saveForLevel(catalog.levels[16]);save.reducedMotion=false;let stored=JSON.stringify(save);
 const game=createGame({renderer,catalog,storage:{getItem:()=>stored,setItem:(_,s)=>stored=s},platform:{now:h.now,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer}});
 try{
  h.flushFrame();game.action('chapter');game.advanceTime(1200);
  game.action('level:17');game.advanceTime(0);const surface=surfaces.at(-1),copies=()=>surface.context.calls.filter(c=>c[0]==='drawImage'&&c[1]===h.canvas).length;
  const count=copies();game.advanceTime(510);assert.equal(copies(),count+1);
  const allocations=surfaces.length;game.advanceTime(40);
  assert.equal(game.getState().mode,'play');assert.equal(copies(),count+1,'no canvas read/copy on first play frame');assert.equal(surfaces.length,allocations);
  assert(surface.canvas.width<=360&&surface.canvas.height<=720);
  game.advanceTime(180);assert.equal(surface.canvas.width,1);assert.equal(surface.canvas.height,1);
  game.action('chapter');game.advanceTime(1200);game.action('level:17');game.advanceTime(510);game.setHidden(true);game.setHidden(false);h.flushFrame();
  assert.equal(game.getState().mode,'chapter');assert.equal(surface.canvas.width,1,'cancelled focus releases its snapshot');
 }finally{game.destroy();}
});
