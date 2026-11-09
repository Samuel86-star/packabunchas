import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {returnHome,createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {PRODUCTION_CAMPAIGN}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt,move,turnCabin,holdCabin,complete,validCabinState}=requireFromTest(path.join(root,'dist/core.js'));
const level=PRODUCTION_CAMPAIGN.levels.at(-1);
const steps=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-51-60.json',import.meta.url))).candidates.at(-1).referenceSteps;

function applyStep(attempt,step){
 if(step.type==='place')return move(level,attempt,step.id,step.pose);
 if(step.type==='remove')return move(level,attempt,step.id,null);
 if(step.type==='turn')return turnCabin(level,attempt,step.index);
 if(step.type==='hold')return holdCabin(level,attempt,step.index);
 throw Error('Unknown reference step '+step.type);
}

function finalAttempt(){
 const attempt=newAttempt(level);
 for(const step of steps.slice(0,-1))assert(applyStep(attempt,step),JSON.stringify(step));
 assert(validCabinState(level,attempt));assert(!complete(level,attempt.placements));
 const proof=structuredClone(attempt);assert(applyStep(proof,steps.at(-1)));assert(validCabinState(level,proof));assert(complete(level,proof.placements));
 return attempt;
}

function departure({replay=false,reduced=false}={}){
 const attempt=finalAttempt(),save=saveForLevel(level);save.current=attempt;save.reducedMotion=reduced;save.learned={turn:true,heavy:true,hold:true};if(replay)save.cleared[60]=true;
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');
 const target=steps.at(-1),piece=f.game.getState().pieces.find(p=>p.id===target.id),[cx,cy]=piece.cells[0],point={x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u};
 touchPoint(f.h,f.game,'TouchStart',point);touchPoint(f.h,f.game,'TouchEnd',point);f.h.flushFrame();
 for(let n=0;n<4&&f.game.getState().pieces.find(p=>p.id===target.id).rotation!==target.pose.r;n++)click(f.h,f.game,'rotate');
 const preview=dragPiece(f.h,f.game,target.id,target.pose,{advanceMs:0});assert(preview?.valid);assert.equal(f.game.getState().mode,'launch');return {...f,seed};
}
function assertFinished(f,{allowCurrent=false,mode='chapter'}={}){
 const state=f.game.getState();assert.equal(state.mode,mode);assert.equal(state.journey.chapterId,6);assert.equal(state.progress.cleared.length,60);
 assert(state.journey.chapters.every(chapter=>chapter.complete));assert(!state.buttons.some(button=>button.id==='level-61'||button.id==='next'));
 if(mode==='chapter')for(const button of state.buttons.filter(b=>b.id.startsWith('level-')))assert.match(button.label,/已完成|继续/);
 const saved=JSON.parse(f.seed.get(SAVE_KEY));if(allowCurrent)assert.equal(saved.current?.levelId,60);else assert.equal(saved.current,null);assert.equal(saved.pendingResult,null);
 assert.equal(saved.cleared[60],true);
}
function collectFinalPostcard(f){
 assert.equal(f.game.getState().mode,'reward');assert.equal(f.game.getState().completionReward.chapterEnd,true);assert.equal(f.game.getState().completionReward.count,4);
 f.game.advanceTime(1359);assert.equal(f.game.getState().mode,'reward');f.game.advanceTime(1);assert.equal(f.game.getState().mode,'postcard');assert.equal(f.game.getState().journey.postcardId,6);
 f.game.advanceTime(720);click(f.h,f.game,'journey-next');assert.equal(f.game.getState().mode,'chapter');
}
legacyTest('level 60 first clear keeps takeoff, collects the final postcard and returns to the completed route',()=>{
 const f=departure();f.game.advanceTime(2399);assert.equal(f.game.getState().mode,'launch');assert.equal(f.game.getState().completionReward,null);
 f.game.advanceTime(1);collectFinalPostcard(f);assertFinished(f);assert.equal(f.game.getState().chapterTransition,null);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);
 assert.equal(f.game.getState().mode,'chapter');click(f.h,f.game,'level-60');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,60);
 click(f.h,f.game,'back');assertFinished(f,{allowCurrent:true,mode:'chapter'});click(f.h,f.game,'menu');returnHome(f.h,f.game);assert.equal(f.game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],'继续第 60 关');
 click(f.h,f.game,'home-continue');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,60);f.game.destroy();
});
legacyTest('level 60 replay returns straight to the completed route without rewards',()=>{
 const f=departure({replay:true});f.game.advanceTime(2399);assert.equal(f.game.getState().mode,'launch');f.game.advanceTime(1);assertFinished(f,{mode:'chapter'});
 assert.equal(f.game.getState().chapterTransition.kind,'journey-complete');assert.equal(f.game.getState().completionReward,null);f.game.advanceTime(240);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
});
legacyTest('hide and reload throughout the final departure preserves completion without replaying animation',()=>{
 for(const at of [0,560,1490,1500]){
  const f=departure();f.game.advanceTime(at);f.h.trigger('Hide');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
  assert.equal(JSON.parse(f.seed.get(SAVE_KEY)).cleared[60],true);
  const g={...createLegacyFixture({seed:f.seed}),seed:f.seed};assert.equal(g.game.getState().mode,'postcard');assert.equal(g.game.getState().chapterTransition,null);assert.equal(g.game.getState().completionReward,null);
  click(g.h,g.game,'journey-next');assertFinished(g);assert.equal(g.h.frames.size,g.game.getState().ambient.active?1:0);g.game.destroy();
 }
});
legacyTest('reduced-motion final acknowledges completion without a nonexistent next chapter',()=>{
 const f=departure({reduced:true});f.game.advanceTime(2400);assert.equal(f.game.getState().mode,'postcard');assert.equal(f.game.getState().chapterTransition,null);
 click(f.h,f.game,'journey-next');assertFinished(f);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
});

legacyTest('completed level-60 checkpoint without an attempt can be acknowledged permanently',()=>{
 const save=saveForLevel(level);save.cleared[60]=true;save.current=null;save.pendingResult={levelId:60,first:true,independent:true};save.learned={turn:true,heavy:true,hold:true};
 const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f={...createLegacyFixture({seed}),seed};assert.equal(f.game.getState().mode,'postcard');click(f.h,f.game,'journey-next');assertFinished(f);f.game.destroy();
 const g=createLegacyFixture({seed});assert.equal(g.game.getState().mode,'home');g.game.destroy();
});
