import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_LEVELS,LINKED_CATALOG as catalog} from '../linked-level.js';
import {newAttempt,move,turnCabin} from '../core.js';
import {freshSave} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';
const level=LINKED_LEVELS[5];
function session({feedback=true,reduced=false,sound=true,blocked=false}={}){
 const save=freshSave(catalog),a=newAttempt(level);turnCabin(level,a);turnCabin(level,a);
 assert(move(level,a,'D',{x:1,y:1,r:0}));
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
  assert.deepEqual(sounds.map(s=>s.kind),['cabin','cabin-seat']);assert(sounds.every(s=>s.detail.finale));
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
   if(options.feedback===false){assert.equal(catalog.feel.cue(ui()),undefined);assert.equal(catalog.feel.ease(ui(),.5),undefined);assert.equal(sounds.some(s=>s.kind==='cabin-seat'),false);assert(sounds.every(s=>!s.detail.finale));}
  }finally{game.destroy();}
 }
});
test('held side never gets dual-cabin feedback; effects never apply to earlier levels',()=>{
 const {game,ui}=session();
 try{
  game.action('hold:0');game.action('turn-cabin:1');game.advanceTime(0);
  assert.equal(ui().cabinMotion.groups.length,1);assert.equal(ui().cabinMotion.impact.heavy,null);
  assert.match(catalog.feel.cue(ui()),/稳住一边/);
  for(const l of LINKED_LEVELS.slice(0,5))assert.equal(catalog.feel.enabled(l,{feedback:true}),false);
  assert.equal(Math.abs(catalog.feel.ease(ui(),0)),0);assert.equal(catalog.feel.ease(ui(),1),1);
 }finally{game.destroy();}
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
