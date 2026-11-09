import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt,complete}=requireFromTest(path.join(root,'dist/core.js'));
const {nextLinkedHint,applyLinkedStep}=requireFromTest(path.join(root,'dist/linked-hint.js'));
const levels=catalog.levels.filter(l=>l.id>=41);
function fixture(level,a){
 const save=saveForLevel(level);Object.assign(save,{current:structuredClone(a),sound:true,reducedMotion:false});
 const f=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])});click(f.h,f.game,'home-continue');return f;
}
function first(level,type){const a=newAttempt(level);for(let i=0;i<30;i++){const step=nextLinkedHint(level,a);if(step.type===type)return {a,step};assert(applyLinkedStep(level,a,step));}throw Error('missing step');}
const poses=s=>s.pieces.map(p=>({id:p.id,placed:p.placed,rotation:p.rotation}));
const labels=h=>h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
legacyTest('41–50: rapid hint then undo removes the obsolete suggested selection as well as the target',()=>{
 for(const level of levels){const {a,step}=first(level,'place'),f=fixture(level,a);try{
  click(f.h,f.game,'hint');const before=f.game.getState();assert(dragPiece(f.h,f.game,step.id,step.pose,{advanceMs:0}).valid);
  if(complete(level,Object.fromEntries(f.game.getState().pieces.filter(p=>p.placed).map(p=>[p.id,p.placed])))){
   assert.equal(f.game.getState().mode,'launch');
   for(const id of ['hint','undo']){const b=before.buttons.find(b=>b.id===id),point={x:b.x+b.w/2,y:b.y+b.h/2};touchPoint(f.h,f.game,'TouchStart',point);touchPoint(f.h,f.game,'TouchEnd',point);}
   f.game.advanceTime(0);assert.equal(f.game.getState().mode,'launch');continue;
  }
  assert.equal(f.game.getState().mode,'play');click(f.h,f.game,'hint');const hint=f.game.getState().hint;assert.equal(hint.status,'ready');
  click(f.h,f.game,'undo');const s=f.game.getState();assert.deepEqual(poses(s),poses(before));assert.equal(s.hint,null);assert.equal(s.landing,null);assert.equal(s.resonance,null);
  assert.equal(s.selected,null,`L${level.id}: undo must not keep the old hint's ${hint.id} selected`);
 }finally{f.game.destroy();}}
});
legacyTest('41–50: hint or undo during a turn takes effect now, without a delayed latch or replayed input',()=>{
 for(const level of levels)for(const command of ['hint','undo'])for(const elapsed of [0,100,500]){
  const {a,step}=first(level,'turn'),f=fixture(level,a);try{
   const before=f.game.getState();click(f.h,f.game,step.button);assert(f.game.getState().cabinMotion);
   f.game.advanceTime(elapsed);const rotated=f.game.getState();assert(rotated.cabinMotion);
   click(f.h,f.game,step.button);assert.deepEqual(poses(f.game.getState()),poses(rotated));assert.equal(f.game.getState().undoCount,rotated.undoCount,'repeated turn does not queue a second move');
   assert(!rotated.buttons.find(b=>b.id===command).disabled,`L${level.id}: ${command} can interrupt presentation`);
   f.h.context.calls.length=0;click(f.h,f.game,command);const after=f.game.getState();
   assert.equal(after.cabinMotion,null);assert.equal(after.resonance,null);assert.equal(after.landing,null);
   if(command==='undo'){assert.deepEqual(poses(after),poses(before));assert.equal(after.undoCount,before.undoCount);assert.equal(after.selected,null);}
   else{const expected=structuredClone(a);assert(applyLinkedStep(level,expected,step));assert.deepEqual(after.hint,nextLinkedHint(level,expected));assert.deepEqual(poses(after),poses(rotated));assert(labels(f.h).join('').replace(/\s/g,'').includes(after.hint.text.replace(/^下一步：/,'').replace(/\s/g,'')));}
   const sounds=f.h.audioStarts;f.game.advanceTime(1200);assert.equal(f.h.audioStarts,sounds,'cancelled presentation never plays its old latch later');assert.deepEqual(poses(f.game.getState()),poses(after));assert.deepEqual(f.game.getState().hint,after.hint);
  }finally{f.game.destroy();}
 }
});
legacyTest('48/50: landing → turn → hint → undo follows current positions, not the cancelled animation',()=>{
 for(const [id,n]of [[48,1],[50,2],[50,4]]){
  const level=levels.find(l=>l.id===id),a=newAttempt(level);for(let i=0;i<n;i++)assert(applyLinkedStep(level,a,nextLinkedHint(level,a)));
  const drop=nextLinkedHint(level,a),f=fixture(level,a);try{
   click(f.h,f.game,'hint');assert(dragPiece(f.h,f.game,drop.id,drop.pose,{advanceMs:0}).valid);assert(f.game.getState().landing.milestone);
   assert(applyLinkedStep(level,a,drop));const turn=nextLinkedHint(level,a);assert.equal(turn.type,'turn');const seated=f.game.getState();
   click(f.h,f.game,turn.button);assert.equal(f.game.getState().landing,null);click(f.h,f.game,'hint');assert.equal(f.game.getState().hint?.status,'ready');
   click(f.h,f.game,'undo');assert.deepEqual(poses(f.game.getState()),poses(seated));assert.equal(f.game.getState().selected,null);
   click(f.h,f.game,'hint');assert.deepEqual(f.game.getState().hint,turn);
  }finally{f.game.destroy();}
 }
});
