import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createLegacyFixture,click,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
import {runStep} from './linked-touch-helpers.mjs';
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt}=requireFromTest(path.join(root,'dist/core.js'));
const {applyLinkedStep}=requireFromTest(path.join(root,'dist/linked-hint.js'));
const candidates=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-51-60.json',import.meta.url))).candidates;
legacyTest('native full chapter reference and live hints finish 51–60 and keep sixty progress records',()=>{
 for(const hints of [false,true]){
  const save=saveForLevel(catalog.levels[50]);save.current=newAttempt(catalog.levels[50]);save.reducedMotion=false;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createLegacyFixture({seed});click(h,game,'home-continue');
  assert.equal(game.getState().heldCabin,0);
  for(const candidate of candidates){
   assert.equal(game.getState().level.id,candidate.id);let n=0;
   while(game.getState().mode==='play'&&n<40){let step=candidate.referenceSteps[n];if(hints){click(h,game,'hint');step=game.getState().hint;assert.equal(step?.status,'ready');}runStep(h,game,step);n++;}
   assert.equal(game.getState().mode,'launch',`L${candidate.id}`);assert.equal(game.getState().assisted,hints);
   if(candidate.id<60){game.advanceTime(4380);assert.equal(game.getState().mode,'chapter');click(h,game,'level-'+(candidate.id+1));}
   else{
    game.advanceTime(2400);assert.equal(game.getState().mode,'reward');assert.equal(game.getState().completionReward.chapterEnd,true);
    game.advanceTime(1360);assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.postcardId,6);game.advanceTime(720);
    click(h,game,'journey-next');
   }
  }
  assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,6);assert.equal(game.getState().progress.cleared.length,60);game.destroy();
 }
});
legacyTest('50-level saves, pending departure and replays migrate without losing progress or hints',()=>{
 const l=catalog.levels[49],route=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-41-50.json',import.meta.url))).candidates.at(-1).referenceSteps;
 for(const mode of ['cleared','pending','replay']){
  const save=saveForLevel(l);save.reducedMotion=false;save.cleared[50]=true;save.independent[50]=true;save.hintUsed['48:1']=true;save.learned={turn:true,heavy:true,hold:true};save.current=null;
  if(mode!=='cleared')save.current=newAttempt(l);
  if(mode==='pending'){for(const s of route)assert(applyLinkedStep(l,save.current,s));save.pendingResult={levelId:50,first:true,independent:true};}
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createLegacyFixture({seed});if(game.getState().mode==='home')click(h,game,'home-continue');
  if(mode==='pending'){
   assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.postcardId,5);click(h,game,'journey-next');assert.equal(game.getState().mode,'travel');
   game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');click(h,game,'level-51');
  }
  assert.equal(game.getState().level.id,mode==='replay'?50:51);if(mode!=='replay')assert.equal(game.getState().heldCabin,0);
  const stored=JSON.parse(seed.get(SAVE_KEY));assert.deepEqual(stored.cleared,save.cleared);assert.deepEqual(stored.independent,save.independent);assert.equal(stored.hintUsed['48:1'],true);game.destroy();
 }
});
legacyTest('native swap and release hints persist through interruption, undo and re-entry',()=>{
 for(const id of [52,53,58,60]){
  const l=catalog.levels[id-1],save=saveForLevel(l);save.current=newAttempt(l);save.reducedMotion=false;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createLegacyFixture({seed});click(h,game,'home-continue');
  click(h,game,'hint');const before=game.getState(),step=before.hint;runStep(h,game,step);click(h,game,'hint');assert.equal(game.getState().hint?.status,'ready');
  click(h,game,'undo');assert.equal(game.getState().hint,null);assert.equal(game.getState().resonance,null);assert.equal(game.getState().heldCabin,before.heldCabin);assert.deepEqual(game.getState().pieces,before.pieces);
  click(h,game,'hint');const expected=game.getState();h.trigger('Hide');h.trigger('Show');game.advanceTime(1200);assert.deepEqual(game.getState().hint,expected.hint);game.destroy();
  const restored=createLegacyFixture({seed});click(restored.h,restored.game,'home-continue');assert.equal(restored.game.getState().heldCabin,expected.heldCabin);assert.deepEqual(restored.game.getState().hint,expected.hint);restored.game.destroy();
 }
});
