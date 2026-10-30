import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {LINKED_CAMPAIGN_LEVELS as levels} from '../linked-campaign-data.js';
import {newAttempt,complete,validCabinState,validLayout} from '../core.js';
import {applyLinkedStep,nextLinkedHint} from '../linked-hint.js';
import {freshSave,decodeSave,continuationLevel,SAVE_KEY} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';

const candidates=JSON.parse(readFileSync(new URL('./fixtures/levels-31-40.json',import.meta.url))).candidates;
function session(seed=freshSave(catalog)){
 const data=new Map([[SAVE_KEY,JSON.stringify(seed)]]);
 const game=createGame({catalog,storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},renderer:{getLayout:layout,draw:()=>[]},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 game.action('continue');game.advanceTime(0);return {game,data};
}
test('ten approved layouts and reference routes remain legal; live hints solve each actual starting position',()=>{
 assert.deepEqual(levels.map(l=>l.id),Array.from({length:10},(_,i)=>i+31));
 for(const [i,l]of levels.entries()){
  const {feedbackStage,lessonKind,...layout}=l;assert.deepEqual(layout,candidates[i].level);
  const a=newAttempt(l);assert(validCabinState(l,a));assert(validLayout(l,a.placements));
  for(const step of candidates[i].referenceSteps)assert(applyLinkedStep(l,a,step));
  assert(complete(l,a.placements));
  const b=newAttempt(l),seen=new Set();
  while(!complete(l,b.placements)){
   const h=nextLinkedHint(l,b);assert.equal(h.status,'ready');assert(!seen.has(h.position));seen.add(h.position);assert(seen.size<40);
   assert(applyLinkedStep(l,b,h));assert(validCabinState(l,b));assert(validLayout(l,b.placements));
  }
 }
});
test('31–40 hints and restarts persist in the formal campaign save',()=>{
 for(const l of levels){
  const seed=freshSave(catalog);seed.cleared=Object.fromEntries(Array.from({length:l.id-1},(_,i)=>[i+1,true]));seed.current=newAttempt(l);
  const {game,data}=session(seed);
  try{
   assert.equal(game.getState().level.id,l.id);assert.equal(game.getState().mode,'play');game.action('hint');
   const decoded=decodeSave(data.get(SAVE_KEY),catalog);assert.equal(decoded.recovered,false);assert.equal(decoded.save.current.levelId,l.id);
   assert.equal(decoded.save.current.hint.status,'ready');assert.equal(continuationLevel(decoded.save,catalog),l.id);
   game.action('restart');assert.equal(game.getState().hint,null);
   assert.deepEqual(game.getState().progress.cleared,Object.keys(seed.cleared).map(Number));
  }finally{game.destroy();}
 }
});
test('only discovery levels teach new mechanics; finale effects are reserved for 40',()=>{
 const save=freshSave(catalog);
 for(const l of levels){
  const a=newAttempt(l),g=catalog.guide(l,a,save);
  assert.equal(g?.stage??null,({31:'intro',33:'load',37:'hold'})[l.id]??null);
  const calls=[],ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});
  catalog.feel.overlay(ctx,{level:l,a,save,mode:'launch',launchTime:100,reduced:false},{y:300,h:108});
  assert.equal(calls.filter(c=>c[0]==='fillRect').length,l.id===40?24:0);
  assert(catalog.feel.enabled(l,save));assert(!catalog.feel.enabled(l,{feedback:false}));
 }
});
