import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {makeRenderer} from '../render.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {harness,loadRendererArt} from './fixtures/canvas-runtime.js';

function saveForLevel(level){
 const save=freshSave(catalog);for(let id=1;id<level.id;id++)save.cleared[id]=save.independent[id]=true;
 save.current=newAttempt(level);return save;
}
function touchPoint(h,game,type,point,id=1){
 const method={TouchStart:'pointerDown',TouchMove:'pointerMove',TouchEnd:'pointerUp'}[type];
 game[method]({id,point,touch:true});
}
function click(h,game,id,touchId=1,{settleRoute=true}={}){
 const button=game.getButtons().find(item=>item.id===id);assert(button,`Button ${id} is visible`);
 game.action(button.action);h.flushFrame();
 const focus=game.getState().routeDeparture;if(settleRoute&&focus)game.advanceTime(550-focus.elapsed);
}
function fixture({reduced=false,id=6}={}){
 const save=saveForLevel(catalog.levels[id-1]);save.reducedMotion=reduced;
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),h=harness(),renderer=makeRenderer(h.canvas,{catalog,touchOnly:true});
 loadRendererArt(renderer);
 const game=createGame({catalog,renderer,storage:{getItem:key=>seed.get(key),setItem:(key,value)=>seed.set(key,value)},
  platform:{now:h.now,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer}});
 h.flushFrame();click(h,game,'home-route');game.advanceTime(1200);return {h,game,seed};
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
 for(const event of ['hide','resize']){
  const {h,game}=fixture();try{
   click(h,game,'level-6',1,{settleRoute:false});game.advanceTime(200);
   if(event==='hide'){game.setHidden(true);game.setHidden(false);}else game.resize();
   game.advanceTime(1000);
   assert.equal(game.getState().routeDeparture,null);assert.equal(game.getState().mode,'chapter');
   click(h,game,'level-6');assert.equal(game.getState().mode,'play');
  }finally{game.destroy();}
 }
});
test('reduced motion starts directly and locked nodes stay inert',()=>{
 const {h,game}=fixture({reduced:true});try{
  const state=game.getState(),locked=state.route.points.find(point=>point.l.id===7);
  assert(locked.l.id>state.progress.unlocked);assert.equal(state.buttons.find(button=>button.id==='level-7').disabled,true);
  touchPoint(h,game,'TouchStart',{x:locked.x,y:locked.y});touchPoint(h,game,'TouchEnd',{x:locked.x,y:locked.y});
  assert.equal(game.getState().mode,'chapter');
  game.action('level:7');assert.equal(game.getState().mode,'chapter','locked route action remains inert');
  click(h,game,'level-6',1,{settleRoute:false});assert.equal(game.getState().mode,'play');assert.equal(game.getState().routeDeparture,null);
 }finally{game.destroy();}
});

test('route fade snapshots before handoff, reuses the same surface and releases on cancel/end',()=>{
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
