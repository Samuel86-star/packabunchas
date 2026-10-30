import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {layout} from '../render.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
function session(reduced=false,systemReduced=false){
 const save=freshSave(catalog);save.reducedMotion=reduced;
 const data=new Map([[SAVE_KEY,JSON.stringify(save)]]),frames=new Map();let id=0,ui;
 const game=createGame({catalog,storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},renderer:{getArtStatus:()=>({'journal-play-sky':'ready'}),getLayout:layout,draw:s=>(ui=s,[])},platform:{now:()=>0,reducedMotion:systemReduced,requestFrame:fn=>{frames.set(++id,fn);return id;},cancelFrame:id=>frames.delete(id),setTimer:()=>1,clearTimer(){}}});
 game.advanceTime(1000);return {game,frames,ui:()=>ui};
}
test('60Hz jitter never drops an available frame; 120Hz stays capped with one RAF chain',()=>{
 for(const hz of [60,120]){
  const {game,frames,ui}=session();let paints=0;
  try{
   for(let i=0;i<=hz;i++){
    assert.equal(frames.size,1,'one scheduled game callback');
    const [id,callback]=frames.entries().next().value;frames.delete(id);
    const before=ui(),t=i*1000/hz+(hz===60&&i%2?2:0);
    callback(t);if(ui()!==before)paints++;
   }
   assert.equal(paints,61,hz+'Hz: one initial frame plus 60 updates');
   game.action('menu');
   const [inputId,inputFrame]=frames.entries().next().value;frames.delete(inputId);inputFrame(1001);
   assert.equal(ui().modal,'menu','explicit input paints even before the ambient deadline');
   game.action('close');
   game.setHidden(true);assert.equal(frames.size,0);
   game.setHidden(false);
   const [id,callback]=frames.entries().next().value;frames.delete(id);callback(10000);
   assert.equal(frames.size,1,'resume does not schedule catch-up loops');
  }finally{game.destroy();}
 }
});
test('ambient clock animates browsing and play, pauses under modal and in background',()=>{
 const {game,frames}=session();
 try{
  assert(game.getState().ambient.active);assert(frames.size>0);
  game.action('friends');game.advanceTime(0);assert(game.getState().pageTransition);
  const before=game.getState().ambient.time;game.advanceTime(500);
  assert.equal(game.getState().pageTransition,null);assert.equal(game.getState().ambient.time,before+500);
  game.action('menu');game.advanceTime(0);const paused=game.getState().ambient.time;
  game.advanceTime(1000);assert.equal(game.getState().ambient.time,paused);assert.equal(frames.size,0);
  game.action('close');game.advanceTime(0);assert(frames.size>0);
  game.setHidden(true);assert.equal(frames.size,0);game.advanceTime(1000);assert.equal(game.getState().ambient.time,paused);
  game.setHidden(false);game.advanceTime(10);assert.equal(game.getState().ambient.time,paused+10);
  game.action('home');game.advanceTime(0);game.action('continue');game.advanceTime(0);assert(game.getState().ambient.active);
 }finally{game.destroy();assert.equal(frames.size,0);}
});
test('saved and system reduced motion suppress ambient refresh and page fades',()=>{
 for(const flags of [[true,false],[false,true]]){
  const {game,frames}=session(...flags);
  try{game.action('album');game.advanceTime(1000);assert.equal(game.getState().pageTransition,null);assert.equal(game.getState().ambient.time,0);assert.equal(frames.size,0);}finally{game.destroy();}
 }
});

test('route entry starts immediately, advances without input, pauses and resets on chapter changes',()=>{
 const {game,frames,ui}=session();
 try{
  game.action('chapter');game.advanceTime(0);assert.equal(ui().routeElapsed,0);assert(frames.size>0);
  game.advanceTime(350);assert.equal(ui().routeElapsed,350);
  game.redraw();game.advanceTime(0);assert.equal(ui().routeElapsed,350);
  game.action('menu');game.advanceTime(400);assert.equal(ui().routeElapsed,350);
  game.action('close');game.advanceTime(100);assert.equal(ui().routeElapsed,450);
  game.action('chapter:2');game.advanceTime(0);assert.equal(ui().routeElapsed,0);
  game.advanceTime(1400);game.action('home');game.advanceTime(0);
  game.action('chapter');game.advanceTime(0);assert.equal(ui().routeElapsed,0);
 }finally{game.destroy();}
});
