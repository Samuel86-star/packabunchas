import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_LEVELS,LINKED_CATALOG as catalog} from '../linked-level.js';
import {newAttempt,move,turnCabin} from '../core.js';
import {freshSave} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';
import {CAMPAIGN} from '../levels.js';
function session({feedback=true,reduced=false,sound=true,blocked=false,levelId=6,prepare=levelId===6}={}){
 const level=LINKED_LEVELS[levelId-1],save=freshSave(catalog),a=newAttempt(level);
 if(prepare){turnCabin(level,a);turnCabin(level,a);assert(move(level,a,'D',{x:1,y:1,r:0}));}
 if(blocked)assert(move(level,a,'E',{x:4,y:0,r:0}));
 Object.assign(save,{current:a,feedback,reducedMotion:reduced,sound});
 const sounds=[],data=new Map([[catalog.saveKey,JSON.stringify(save)]]);let ui,frames=0;
 const game=createGame({catalog,storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},renderer:{getLayout:layout,draw:s=>(ui=s,[])},platform:{now:()=>0,requestFrame:()=>++frames,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:(kind,detail)=>sounds.push({kind,detail})}});
 game.advanceTime(0);return {game,sounds,ui:()=>ui,frames:()=>frames};
}
test('heavy relay has one drive and one synchronized latch, pauses and returns to rest',()=>{
 const {game,sounds,ui}=session();
 try{
  game.action('turn-cabin:1');game.advanceTime(200);
  assert.equal(ui().cabinMotion.impact.heavy,'D');assert.equal(ui().cabinMotion.groups.length,2);
  assert.match(catalog.feel.cue(ui()),/重型调头/);
  assert.equal(game.getState().pieces.find(p=>p.id==='D').rotation,3);
  game.action('menu');game.advanceTime(3000);assert.equal(ui().cabinMotion.elapsed,200);
  assert.equal(sounds.filter(s=>s.kind==='cabin-seat').length,0);
  game.action('close');game.advanceTime(360);
  assert.equal(ui().cabinMotion,null);assert.match(catalog.feel.cue(ui()),/咔哒/);
  assert.deepEqual(sounds.map(s=>s.kind),['cabin','cabin-seat']);assert(sounds.every(s=>s.detail.linkedLevel===6));
  game.advanceTime(1200);assert.equal(ui().resonance,null);assert.equal(sounds.length,2);
  game.action('undo');game.advanceTime(0);assert.equal(ui().resonance,null);
  game.action('turn-cabin:1');game.advanceTime(560);assert.equal(sounds.filter(s=>s.kind==='cabin-seat').length,2);
  game.action('restart');game.advanceTime(0);assert.equal(ui().resonance,null);
 }finally{game.destroy();}
});
test('blocked turns, muted audio, feedback off and reduced motion respect their contracts',()=>{
 for(const options of [{blocked:true},{sound:false},{feedback:false},{reduced:true}]){
  const {game,sounds,ui}=session(options);
  try{
   game.action('turn-cabin:1');game.advanceTime(0);
   if(options.blocked){assert.equal(ui().cabinMotion,null);assert.equal(ui().resonance,null);assert.deepEqual(sounds.map(s=>s.kind),['reject']);}
   if(options.reduced){assert.equal(ui().cabinMotion,null);assert.match(catalog.feel.cue(ui()),/已调头/);}
   game.advanceTime(600);
   if(options.sound===false)assert.deepEqual(sounds,[]);
   if(options.feedback===false){assert.equal(catalog.feel.cue(ui()),undefined);assert.equal(catalog.feel.ease(ui(),.5),undefined);assert.equal(sounds.some(s=>s.kind==='cabin-seat'),false);assert(sounds.every(s=>!s.detail.linkedLevel));}
  }finally{game.destroy();}
 }
});
test('held side never gets dual-cabin feedback; release campaign never enables sample effects',()=>{
 const {game,ui}=session();
 try{
  game.action('hold:0');game.action('turn-cabin:1');game.advanceTime(0);
  assert.equal(ui().cabinMotion.groups.length,1);assert.equal(ui().cabinMotion.impact.heavy,null);
  assert.match(catalog.feel.cue(ui()),/稳住一边/);
  for(const l of CAMPAIGN.levels)assert.equal(catalog.feel.enabled(l,{feedback:true}),false);
  assert.equal(Math.abs(catalog.feel.ease(ui(),0)),0);assert.equal(catalog.feel.ease(ui(),1),1);
 }finally{game.destroy();}
});
test('first five lessons emit feedback for the actual cabin mechanics, never fake coupling',()=>{
 for(const levelId of [1,2,3,4,5]){
  const {game,ui,sounds}=session({levelId});
  try{
   game.action('turn-cabin:0');game.advanceTime(100);
   assert.equal(ui().cabinMotion.impact.heavy,null,'no heavy impact while heavy remains in tray');
   assert.equal(ui().cabinMotion.groups.length,levelId>=4?2:1);
   if(levelId===1)assert.match(catalog.feel.cue(ui()),/全舱/);
   if(levelId===3)assert.match(catalog.feel.cue(ui()),/只转左舱.*右舱保持不动/);
   if(levelId>=4)assert.match(catalog.feel.cue(ui()),/双舱/);
   game.advanceTime(460);assert.deepEqual(sounds.map(s=>s.kind),['cabin','cabin-seat']);
   assert(sounds.every(s=>s.detail.linkedLevel===levelId));
   if(levelId===2)assert.equal(catalog.feel.cue(ui()),undefined,'unfinished loading instruction stays visible');
  }finally{game.destroy();}
 }
});
test('level 5 latch, release, side swap and undo track the real held cabin without extra moves',()=>{
 const {game,ui,sounds}=session({levelId:5});
 try{
  const poses=game.getState().pieces.map(p=>p.placed);
  for(const held of [0,1,null]){
   game.action(`hold:${held===0?0:1}`);game.advanceTime(0);
   assert.equal(ui().resonance.impact.held,held);assert.equal(ui().a.heldCabin,held);
   assert.deepEqual(game.getState().pieces.map(p=>p.placed),poses);
   assert.equal(ui().cabinMotion,null);
  }
  assert.equal(game.getState().undoCount,3);assert.equal(sounds.filter(s=>s.kind==='cabin-hold').length,3);
  game.action('undo');game.advanceTime(0);assert.equal(ui().a.heldCabin,1);assert.equal(ui().resonance,null);
  game.action('turn-cabin:0');game.advanceTime(100);assert.deepEqual(ui().cabinMotion.groups.map(g=>g.index),[0]);
  assert.match(catalog.feel.cue(ui()),/稳住一边/);
 }finally{game.destroy();}
});
test('earlier departure cards count actual crew; confetti and the large gold card stay exclusive to six',()=>{
 for(const level of LINKED_LEVELS){
  const calls=[],ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});
  const a=newAttempt(level);a.placements=Object.fromEntries(level.pieces.map(p=>[p.id,{x:0,y:0,r:0}]));
  const ui={level,a,save:{feedback:true},mode:'launch',launchTime:100,reduced:false};
  catalog.feel.overlay(ctx,ui,{y:300,h:108});
  assert(calls.some(([kind,text])=>kind==='fillText'&&text.startsWith(`${level.pieces.length} / ${level.pieces.length}`)));
  assert.equal(calls.filter(c=>c[0]==='fillRect').length,level.id===6?24:0);
  calls.length=0;ui.reduced=true;catalog.feel.overlay(ctx,ui,{y:300,h:108});assert.equal(calls.filter(c=>c[0]==='fillRect').length,0);
 }
});
test('all earlier stages honor silent, reduced-motion and feedback-off settings',()=>{
 for(const levelId of [1,2,3,4,5])for(const options of [{sound:false},{reduced:true},{feedback:false}]){
  const {game,ui,sounds}=session({levelId,...options});
  try{
   if(levelId===5){game.action('hold:1');game.advanceTime(0);}
   game.action('turn-cabin:0');game.advanceTime(0);
   if(options.reduced)assert.equal(ui().cabinMotion,null);
   game.advanceTime(600);
   if(options.sound===false)assert.deepEqual(sounds,[]);
   if(options.feedback===false){assert.equal(catalog.feel.cue(ui()),undefined);assert.equal(catalog.feel.ease(ui(),.5),undefined);assert(sounds.every(s=>!s.detail.linkedLevel));assert(!sounds.some(s=>['cabin-hold','cabin-seat'].includes(s.kind)));}
  }finally{game.destroy();}
 }
});
test('paused feedback does not keep repainting; leaving the app clears transient feedback',()=>{
 const {game,ui,frames,sounds}=session();
 try{
  game.action('turn-cabin:1');game.advanceTime(100);game.action('menu');
  const before=frames();game.advanceTime(2000);assert.equal(frames(),before);
  game.setHidden(true);game.setHidden(false);game.advanceTime(0);
  assert.equal(ui().cabinMotion,null);assert.equal(ui().resonance,null);
  assert.equal(game.getState().pieces.find(p=>p.id==='D').rotation,3);
  assert.equal(sounds.filter(s=>s.kind==='cabin-seat').length,0);
 }finally{game.destroy();}
});
