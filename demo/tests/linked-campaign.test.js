import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LINKED_CAMPAIGN as catalog} from '../linked-campaign.js';
import {LINKED_CATALOG} from '../linked-level.js';
import {newAttempt,complete,validCabinState,validLayout} from '../core.js';
import {applyLinkedStep,nextLinkedHint} from '../linked-hint.js';
import {freshSave,decodeSave,continuationLevel,SAVE_KEY} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';

const candidates=JSON.parse(readFileSync(new URL('../../docs/secondary-development/levels-31-40/candidates.json',import.meta.url))).candidates;
function session(seed=freshSave(catalog)){
 const data=new Map([[catalog.saveKey,JSON.stringify(seed)],[SAVE_KEY,'release untouched'],[LINKED_CATALOG.saveKey,'six untouched']]);
 const game=createGame({catalog,storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},renderer:{getLayout:layout,draw:()=>[]},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 game.advanceTime(0);return {game,data};
}
test('ten approved layouts and reference routes remain legal; live hints solve each actual starting position',()=>{
 assert.deepEqual(catalog.levels.map(l=>l.id),Array.from({length:10},(_,i)=>i+31));
 for(const [i,l]of catalog.levels.entries()){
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
test('31–40 save/restore, entry, restart and continuous departure use real IDs without touching other saves',()=>{
 const {game,data}=session();
 try{
  assert.equal(game.getState().level.id,31);assert.equal(game.getState().mode,'play');
  for(const id of [1,30,41,31.5,NaN]){game.action('level:'+id);assert.equal(game.getState().level.id,31);}
  for(const l of catalog.levels){
   game.action('level:'+l.id);game.action('hint');game.advanceTime(0);
   const decoded=decodeSave(data.get(catalog.saveKey),catalog);assert.equal(decoded.recovered,false);assert.equal(decoded.save.current.levelId,l.id);
   assert.equal(decoded.save.current.hint.status,'ready');assert.equal(continuationLevel(decoded.save,catalog),l.id);
   game.action('restart');assert.equal(game.getState().hint,null);
   const done=newAttempt(l);for(const step of candidates[l.id-31].referenceSteps)assert(applyLinkedStep(l,done,step));
   const save=freshSave(catalog);save.current=done;save.cleared[l.id]=true;save.pendingResult={levelId:l.id,first:true,independent:true};
   const restored=session(save);try{assert.equal(restored.game.getState().level.id,l.id===40?40:l.id+1);assert.equal(restored.game.getState().mode,l.id===40?'chapter':'play');}finally{restored.game.destroy();}
  }
  assert.equal(data.get(SAVE_KEY),'release untouched');assert.equal(data.get(LINKED_CATALOG.saveKey),'six untouched');
  const cleared=freshSave(catalog);cleared.cleared=Object.fromEntries(catalog.levels.map(l=>[l.id,true]));
  const finished=session(cleared);try{assert.equal(finished.game.getState().mode,'chapter');assert.equal(continuationLevel(cleared,catalog),null);}finally{finished.game.destroy();}
 }finally{game.destroy();}
});
test('only discovery levels teach new mechanics; finale effects are reserved for 40',()=>{
 const save=freshSave(catalog);
 for(const l of catalog.levels){
  const a=newAttempt(l),g=catalog.guide(l,a,save);
  assert.equal(g?.stage??null,({31:'intro',33:'load',37:'hold'})[l.id]??null);
  const calls=[],ctx=new Proxy({},{get:(_,name)=>(...args)=>calls.push([name,...args]),set:()=>true});
  catalog.feel.overlay(ctx,{level:l,a,save,mode:'launch',launchTime:100,reduced:false},{y:300,h:108});
  assert.equal(calls.filter(c=>c[0]==='fillRect').length,l.id===40?24:0);
  assert(catalog.feel.enabled(l,save));assert(!catalog.feel.enabled(l,{feedback:false}));
 }
});
