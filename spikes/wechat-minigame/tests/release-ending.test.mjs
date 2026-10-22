import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createFixture,click,dragPiece,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
const texts=h=>h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
function departure({replay=false,reduced=false}={}){
 const l=LEVELS[29],last=l.pieces.at(-1),placements=structuredClone(l.solution);delete placements[last.id];
 const save=saveForLevel(l,{placements});save.reducedMotion=reduced;save.current.rotations[last.id]=0;if(replay)save.cleared[30]=true;
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createFixture({seed});click(f.h,f.game,'home-continue');dragPiece(f.h,f.game,last.id,l.solution[last.id],{advanceMs:0});return {...f,seed};
}
function assertFinished(f){
 assert.equal(f.game.getState().mode,'chapter');assert.equal(f.game.getState().journey.chapterId,3);
 assert(texts(f.h).includes('30 / 30 关 · 满载而归'));assert(texts(f.h).includes('已完成 6 / 6'));
 assert(!f.game.getState().buttons.some(b=>['level-31','next'].includes(b.id)));
 const saved=JSON.parse(f.seed.get(SAVE_KEY));assert.equal(saved.current,null);assert.equal(saved.pendingResult,null);
 for(const ch of f.game.getState().journey.chapters){assert(ch.complete);assert.equal(ch.fragments.count,4);}
}
test('final first clear keeps takeoff, docks the last fragment, opens Ring postcard and then finishes',()=>{
 const f=departure();
 for(const ms of [100,460,200,739]){f.game.advanceTime(ms);assert.equal(f.game.getState().mode,'launch');}
 f.game.advanceTime(1);assert.equal(f.game.getState().mode,'reward');assert.equal(f.game.getState().completionReward.count,4);
 f.game.advanceTime(1000);assert.equal(f.game.getState().buttons.find(b=>b.id==='reward-album').label,'4 / 4');
 f.game.advanceTime(359);assert.equal(f.game.getState().mode,'reward');f.game.advanceTime(1);assert.equal(f.game.getState().mode,'postcard');
 f.game.advanceTime(720);assert.equal(f.h.frames.size,0);assert.equal(f.game.getState().buttons.find(b=>b.id==='journey-next').label,'回看旅程');
 assert(texts(f.h).includes('30 关完成 · 满载而归'));click(f.h,f.game,'journey-next');assertFinished(f);
 click(f.h,f.game,'postcard');assert.equal(f.game.getState().postcardCelebration,false);click(f.h,f.game,'scene-back');assertFinished(f);
 click(f.h,f.game,'menu');click(f.h,f.game,'modal-home');assert.equal(f.game.getState().buttons.find(b=>b.id==='home-continue').label,'回看救援旅途');click(f.h,f.game,'home-continue');assertFinished(f);
 click(f.h,f.game,'level-30');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,30);f.game.destroy();
});
test('final replay returns straight to completed route after takeoff, without granting or replaying collectibles',()=>{
 const f=departure({replay:true});f.game.advanceTime(1499);assert.equal(f.game.getState().mode,'launch');f.game.advanceTime(1);assertFinished(f);
 assert.equal(f.game.getState().chapterTransition.kind,'journey-complete');f.game.advanceTime(240);assert.equal(f.h.frames.size,0);assert.equal(f.game.getState().completionReward,null);f.game.destroy();
});
test('hide and reload throughout final collection preserves the postcard without repeating animation',()=>{
 for(const at of [0,560,1490,1500,2500,3000,3580]){
  const f=departure();f.game.advanceTime(at);f.h.trigger('Hide');assert.equal(f.h.frames.size,0);f.game.destroy();
  const g={...createFixture({seed:f.seed}),seed:f.seed};assert.equal(g.game.getState().mode,'postcard');assert.equal(g.game.getState().journey.postcardId,3);
  assert.equal(g.game.getState().chapterTransition,null);assert.equal(g.game.getState().completionReward,null);assert.equal(g.h.frames.size,0);
  click(g.h,g.game,'journey-next');assertFinished(g);g.game.destroy();
  const h=createFixture({seed:f.seed});assert.equal(h.game.getState().mode,'home');assert.equal(h.game.getState().chapterTransition,null);h.game.destroy();
 }
});
test('reduced-motion final and home departure acknowledge completion without a nonexistent next chapter',()=>{
 const f=departure({reduced:true});f.game.advanceTime(200);assert.equal(f.game.getState().mode,'postcard');assert.equal(f.game.getState().chapterTransition,null);
 click(f.h,f.game,'menu');click(f.h,f.game,'modal-home');click(f.h,f.game,'home-continue');assertFinished(f);f.game.destroy();
});


test('completed postcard checkpoint without an attempt can be acknowledged permanently',()=>{
 const save=saveForLevel(LEVELS[29]);save.cleared[30]=true;save.current=null;save.pendingResult={levelId:30,first:true,independent:true,stage:'postcard'};
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f={...createFixture({seed}),seed};assert.equal(f.game.getState().mode,'postcard');
 click(f.h,f.game,'journey-next');assertFinished(f);f.game.destroy();const g=createFixture({seed});assert.equal(g.game.getState().mode,'home');g.game.destroy();
});
