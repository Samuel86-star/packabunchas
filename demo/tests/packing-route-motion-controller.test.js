import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PACKING_SAVE_KEY} from '../packing-storage.js';
import {newAttempt} from '../core.js';
import {packingLayout} from '../packing-view.js';

function fixture({id=1,reduced=false,seed=null}={}){
 const save=freshSave(catalog);save.current=newAttempt(catalog.levels[id-1]);save.reducedMotion=reduced;
 for(let n=1;n<id;n++)save.cleared[n]=true;
 const map=seed??new Map([[SAVE_KEY,JSON.stringify(save)]]),view={width:390,height:844,scale:1,offsetX:0,offsetY:0};
 let phase='ready',ui=null,fail=false,writes=0;
 const storage={getItem:key=>map.get(key)??null,setItem(key,value){if(typeof fail==='function'?fail(key,value):fail)throw Error('blocked write');map.set(key,value);writes++;}};
 const renderer={getLayout:(l,a,p)=>packingLayout(l,a,view,p),getResourceState:()=>({phase}),draw:state=>{ui=state;return [];}};
 const game=createGame({catalog,storage,renderer,platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 game.advanceTime(0);
 return {game,map,get ui(){return ui;},get writes(){return writes;},phase:value=>{phase=value;},fail:value=>{fail=value;},paint:()=>game.advanceTime(0)};
}
function solve(h,id=1){
 h.game.action('continue');h.paint();
 for(const [piece,pose] of Object.entries(catalog.levels[id-1].solution)){
  h.game.action('select:'+piece);
  for(let r=0;r<4&&h.game.getState().pieces.find(p=>p.id===piece).rotation!==pose.r;r++)h.game.action('rotate');
  for(let x=0;x<pose.x;x++)h.game.keyDown({key:'ArrowRight',onCanvas:true});
  for(let y=0;y<pose.y;y++)h.game.keyDown({key:'ArrowDown',onCanvas:true});
  h.game.keyDown({key:'Enter',onCanvas:true});
 }
}
function returnRoute(h){h.game.action('result');h.paint();}

test('confirmed first clear yields one receipt at exact first ready frame and consumes no additional save writes',()=>{
 const h=fixture();try{
  solve(h);assert.equal(h.game.getState().mode,'launch');
  const completion=JSON.parse(h.map.get(PACKING_SAVE_KEY)).pendingResult.completionId;
  h.game.action('result');h.phase('loading');h.game.advanceTime(5000);
  assert.equal(h.game.getState().packingRouteMotion,null);
  h.phase('ready');h.game.advanceTime(5000);
  assert.deepEqual(h.game.getState().packingRouteMotion,{receipt:{receiptId:completion,levelId:1,nextLevelId:2,chapterId:1,sectionCompleted:false,modules:1,total:12},elapsed:0,berthElapsed:0,berthIndex:null});
  assert.deepEqual(h.ui.packingRouteMotion,h.game.getState().packingRouteMotion);
  const writes=h.writes;h.game.advanceTime(400);assert.equal(h.game.getState().packingRouteMotion.elapsed,400);
  h.game.advanceTime(201);assert.equal(h.game.getState().packingRouteMotion.receipt,null);assert.equal(h.writes,writes);
  h.game.action('result');h.game.action('retry-save');h.paint();assert.equal(h.game.getState().packingRouteMotion.receipt,null);
 }finally{h.game.destroy();}
});

test('failed completion cannot issue a receipt; confirmed retry issues the real persisted identity once',()=>{
 const h=fixture();try{
  h.fail(true);solve(h);assert.equal(h.game.getState().mode,'play');assert.equal(h.game.getState().packingRouteMotion,null);
  assert.equal(h.game.getState().progress.cleared.includes(1),false);
  h.fail(false);h.game.action('retry-save');const identity=JSON.parse(h.map.get(PACKING_SAVE_KEY)).pendingResult.completionId;
  returnRoute(h);assert.equal(h.game.getState().packingRouteMotion.receipt.receiptId,identity);
  h.game.action('retry-save');h.paint();assert.equal(h.game.getState().packingRouteMotion.elapsed,0);
 }finally{h.game.destroy();}
});

for(const cancel of ['menu','home','hidden','replay','resources','motion'])test(`route receipt cancels on ${cancel} and never resumes`,()=>{
 const h=fixture();try{
  solve(h);returnRoute(h);h.game.advanceTime(100);assert(h.game.getState().packingRouteMotion.receipt);
  if(cancel==='menu'){h.game.action('menu');h.game.action('close');}
  if(cancel==='home'){h.game.action('home');h.game.action('chapter');}
  if(cancel==='hidden'){h.game.setHidden(true);h.game.setHidden(false);}
  if(cancel==='replay'){h.game.action('level:1');h.game.action('chapter');}
  if(cancel==='resources'){h.phase('loading');h.paint();h.phase('ready');}
  if(cancel==='motion'){h.game.action('motion');h.game.action('motion');}
  h.paint();assert.equal(h.game.getState().packingRouteMotion?.receipt??null,null);
  h.game.advanceTime(1000);assert.equal(h.game.getState().packingRouteMotion?.receipt??null,null);
 }finally{h.game.destroy();}
});

test('reduced motion and reload show the committed stable route without a new receipt',()=>{
 const h=fixture({reduced:true});try{
  solve(h);returnRoute(h);assert.equal(h.game.getState().packingRouteMotion,null);assert.equal(h.game.getState().ambient.active,false);
  h.game.action('motion');h.paint();assert.equal(h.game.getState().packingRouteMotion.receipt,null);
  const cold=fixture({seed:h.map});try{cold.game.action('chapter');cold.paint();assert.equal(cold.game.getState().packingRouteMotion.receipt,null);}finally{cold.game.destroy();}
 }finally{h.game.destroy();}
});

test('packing route ambient runs with route resources and pauses for settings, background and reduced motion',()=>{
 const h=fixture();try{
  h.game.action('chapter');h.paint();assert.equal(h.game.getState().ambient.active,true);
  h.game.advanceTime(300);const time=h.game.getState().ambient.time;assert.equal(time,300);
  h.game.action('menu');h.game.advanceTime(200);assert.equal(h.game.getState().ambient.active,false);assert.equal(h.game.getState().ambient.time,time);
  h.game.action('close');h.game.setHidden(true);assert.equal(h.game.getState().ambient.active,false);h.game.setHidden(false);h.paint();assert.equal(h.game.getState().ambient.active,true);
  h.game.action('motion');h.game.advanceTime(200);assert.equal(h.game.getState().ambient.active,false);assert.equal(h.game.getState().ambient.time,time);
 }finally{h.game.destroy();}
});

test('real chapter completion carries its original section through the postcard and travel flow',()=>{
 const h=fixture({id:12});try{
  solve(h,12);assert.equal(h.game.getState().mode,'launch');returnRoute(h);
  h.game.advanceTime(5000);assert.equal(h.game.getState().mode,'postcard');
  h.game.action('journey-next');h.game.advanceTime(5000);h.paint();
  assert.equal(h.game.getState().mode,'chapter');
  const motion=h.game.getState().packingRouteMotion;
  assert.equal(motion.receipt.chapterId,1);assert.equal(motion.receipt.modules,12);assert.equal(motion.receipt.total,12);assert.equal(motion.receipt.sectionCompleted,true);assert.equal(motion.receipt.nextLevelId,13);
  assert.equal(motion.elapsed,0);h.game.advanceTime(600);assert(h.game.getState().packingRouteMotion.receipt);h.game.advanceTime(1134);assert.equal(h.game.getState().packingRouteMotion.receipt,null);
 }finally{h.game.destroy();}
});


test('finishing an already-cleared replay never creates another first-clear receipt',()=>{
 const h=fixture();try{
  solve(h);returnRoute(h);h.game.action('level:1');solve(h);returnRoute(h);
  assert.equal(h.game.getState().packingRouteMotion.receipt,null);
  assert.deepEqual(h.game.getState().progress.cleared,[1]);
 }finally{h.game.destroy();}
});

for(const checkpoint of ['registered','awaiting-registration'])test(`cold ${checkpoint} completion restores progress without replaying its receipt`,()=>{
 const h=fixture();let cold;
 try{
  if(checkpoint==='awaiting-registration')h.fail((key,raw)=>key===PACKING_SAVE_KEY&&!!JSON.parse(raw).pendingResult);
  solve(h);assert.equal(h.game.getState().mode,checkpoint==='registered'?'launch':'play');
  cold=fixture({seed:new Map(h.map)});cold.game.action('continue');cold.paint();
  if(checkpoint==='awaiting-registration'){cold.game.action('retry-save');returnRoute(cold);}
  assert.equal(cold.game.getState().mode,'chapter');
  assert.deepEqual(cold.game.getState().progress.cleared,[1]);
  assert.equal(cold.game.getState().packingRouteMotion.receipt,null);
 }finally{cold?.game.destroy();h.game.destroy();}
});
