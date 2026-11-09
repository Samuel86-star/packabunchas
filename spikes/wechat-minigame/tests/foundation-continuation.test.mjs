import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function finish(f,l){
 for(const piece of l.pieces){
  const p=f.game.getState().pieces.find(p=>p.id===piece.id),[x,y]=p.cells[0],at={x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u};
  touchPoint(f.h,f.game,'TouchStart',at);touchPoint(f.h,f.game,'TouchEnd',at);f.h.flushFrame();
  for(let n=0;n<(4-p.rotation)%4;n++)click(f.h,f.game,'rotate');
  assert(dragPiece(f.h,f.game,p.id,l.solution[p.id],{advanceMs:0}).valid);
 }
}
legacyTest('later foundation puzzles are campaign levels with normal saves, rewards and consecutive successors',()=>{
 for(const id of [19,21,25]){
  const save=saveForLevel(LEVELS[id-1]);save.reducedMotion=false;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});
  click(f.h,f.game,'home-continue');finish(f,LEVELS[id-1]);
  f.game.advanceTime(2399);assert.equal(f.game.getState().mode,'launch');f.game.advanceTime(1181);
  assert.equal(f.game.getState().mode,'chapter');assert.equal(f.game.getState().level.id,id+1);
  const persisted=JSON.parse(seed.get(SAVE_KEY));assert.equal(persisted.cleared[id],true);assert.equal(persisted.current.levelId,id+1);
  f.game.advanceTime(3000);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
 }
});
legacyTest('legacy eighteen-level completion continues at nineteen and silently accounts for Echo fragments',()=>{
 for(const pending of [false,true]){
  const save=saveForLevel(LEVELS[17],{placements:LEVELS[17].solution});save.cleared[18]=true;
  save.current=pending?save.current:null;save.pendingResult=pending?{levelId:18,first:true,independent:true}:null;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});
  if(f.game.getState().mode==='home')click(f.h,f.game,'home-continue');else click(f.h,f.game,'level-19');
  assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,19);
  assert.deepEqual(f.game.getState().journey.chapters[1].fragments.collected,[15,18]);
  assert.equal(f.game.getState().completionReward,null);assert.equal(f.game.getState().chapterTransition,null);
  assert.deepEqual(f.game.getState().progress.cleared,Array.from({length:18},(_,i)=>i+1));f.game.destroy();
 }
});
legacyTest('new in-progress levels preserve positions, spent hints and undo history on hide and reload',()=>{
 const l=LEVELS[28],save=saveForLevel(l,{placements:{A:l.solution.A},hintUsed:{'29:1':true}});
 save.current.history=[{placements:{},rotations:{...save.current.rotations}}];
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');f.h.trigger('Hide');f.game.destroy();
 const g=createLegacyFixture({seed});click(g.h,g.game,'home-continue');
 assert.equal(g.game.getState().level.id,29);assert.deepEqual(g.game.getState().pieces[0].placed,l.solution.A);assert(g.game.getState().hintUsed);assert.equal(g.game.getState().undoCount,1);
 click(g.h,g.game,'undo');assert.equal(g.game.getState().pieces[0].placed,null);assert(g.game.getState().hintUsed);g.game.destroy();
});
