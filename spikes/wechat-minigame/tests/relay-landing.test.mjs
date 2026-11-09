import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt}=requireFromTest(path.join(root,'dist/core.js'));
const {nextLinkedHint,applyLinkedStep}=requireFromTest(path.join(root,'dist/linked-hint.js'));
function session(id,n,{sound=true,feedback=true,reduced=false}={}){
 const level=catalog.levels.find(l=>l.id===id),save=saveForLevel(level);save.current=newAttempt(level);
 // Fixture construction checks rule reachability, not the host's wall-clock
 // search budget; UI hint requests below still use the runtime clock.
 for(let i=0;i<n;i++)assert(applyLinkedStep(level,save.current,nextLinkedHint(level,save.current,{now:()=>0})));
 Object.assign(save,{sound,feedback,reducedMotion:reduced});
 const f=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])});click(f.h,f.game,'home-continue');click(f.h,f.game,'hint');return f;
}
function drop(f){f.h.advanceTimers(150);const step=f.game.getState().hint;assert.equal(step.type,'place');const p=dragPiece(f.h,f.game,step.id,step.pose,{advanceMs:0});assert(p.valid);return f.game.getState().landing;}
const labels=h=>h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
legacyTest('48 transfer and 50 staggered boarding acknowledge actual landings immediately, then yield to the next hint',()=>{
 for(const [id,n,kind,text,count]of [[48,3,'transfer','✓ 已换到右舱',2],[50,2,'boarding','✓ 第1位重型已登船',1],[50,4,'boarding','✓ 两位重型已登船',2]]){
  const f=session(id,n);try{
   const audio=f.h.audioStarts,landing=drop(f);assert.equal(landing.milestone.kind,kind);assert.equal(landing.milestone.count,count);
   assert.equal(f.h.audioStarts-audio,2,'pick and snap each produce one material voice; landing is not swallowed by pick throttling');
   assert(labels(f.h).includes(text));assert.equal(f.game.getState().mode,'play');
   f.h.context.calls.length=0;click(f.h,f.game,'hint');assert.equal(f.game.getState().hint.status,'ready');assert(!labels(f.h).includes(text),'next hint wins immediately');
   // Its local check mark must not compete with the next highlighted action.
   assert(!f.h.context.calls.some(c=>c[0]==='arc'&&c[3]===10),'no confirmation check circle after hint');
  }finally{f.game.destroy();}
 }
});
legacyTest('landing feedback is transient, respects native sound/motion preferences and never returns after undo or background',()=>{
 for(const options of [{},{sound:false},{reduced:true}]){
  const f=session(50,2,options);try{
   const audio=f.h.audioStarts,landing=drop(f);assert.equal(!!landing.milestone,options.feedback!==false);
   if(options.sound===false)assert.equal(f.h.audioStarts,audio);
   f.h.context.calls.length=0;f.game.advanceTime(950);assert(!labels(f.h).some(s=>s.startsWith('✓ 第1位')));
   click(f.h,f.game,'undo');assert.equal(f.game.getState().landing,null);
   click(f.h,f.game,'hint');drop(f);f.h.trigger('Hide');f.h.trigger('Show');f.game.advanceTime(0);assert.equal(f.game.getState().landing,null);
  }finally{f.game.destroy();}
 }
});
legacyTest('cancelled and rejected gestures cannot earn a landing confirmation; full departure keeps priority',()=>{
 const f=session(48,3);try{
  const before=f.game.getState();
  assert(!dragPiece(f.h,f.game,'D',{x:99,y:99,r:2},{advanceMs:0})?.valid);
  const piece=before.pieces.find(p=>p.id==='D'),[x,y]=piece.cells[0],start={x:piece.view.x+(x+.5)*piece.view.u,y:piece.view.y+(y+.5)*piece.view.u};
  touchPoint(f.h,f.game,'TouchStart',start);touchPoint(f.h,f.game,'TouchMove',{x:start.x+20,y:start.y+20});f.h.trigger('TouchCancel');f.game.advanceTime(0);
  assert.equal(f.game.getState().landing,null);assert.deepEqual(f.game.getState().pieces,before.pieces);
 }finally{f.game.destroy();}
 const last=session(50,7);try{drop(last);assert.equal(last.game.getState().mode,'launch');assert.equal(last.game.getState().landing.milestone,undefined);}finally{last.game.destroy();}
});
