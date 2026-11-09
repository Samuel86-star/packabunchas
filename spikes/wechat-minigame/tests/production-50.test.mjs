import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {harness,loadRendererArt,createLegacyFixture,click,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
import {runStep} from './linked-touch-helpers.mjs';
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt}=requireFromTest(path.join(root,'dist/core.js'));
const {applyLinkedStep}=requireFromTest(path.join(root,'dist/linked-hint.js'));
const candidates=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-41-50.json',import.meta.url))).candidates;
legacyTest('native touches complete all new levels through reference and current-state hints',()=>{
 for(const hints of [false,true]){
  const save=saveForLevel(catalog.levels[40]);save.reducedMotion=false;const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createLegacyFixture({seed});click(h,game,'home-continue');
  for(const candidate of candidates){
   assert.equal(game.getState().level.id,candidate.id);let n=0;
   while(game.getState().mode==='play'&&n<50){
    let step=candidate.referenceSteps[n];
    if(hints){click(h,game,'hint');step=game.getState().hint;assert.equal(step?.status,'ready');}
    runStep(h,game,step);n++;
   }
   assert.equal(game.getState().mode,'launch',`L${candidate.id}`);assert.equal(game.getState().assisted,hints);
   if(candidate.id<50){game.advanceTime(4380);assert.equal(game.getState().mode,'chapter');click(h,game,'level-'+(candidate.id+1));}
   else{
    game.advanceTime(2400);assert.equal(game.getState().mode,'reward');assert.equal(game.getState().completionReward.chapterEnd,true);
    game.advanceTime(1360);assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.postcardId,5);game.advanceTime(720);
    click(h,game,'journey-next');assert.equal(game.getState().mode,'travel');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,6);
    click(h,game,'level-51');
   }
  }
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,51);assert.equal(game.getState().journey.chapterId,6);assert.equal(game.getState().progress.cleared.length,50);
  const saved=JSON.parse(seed.get(SAVE_KEY));assert.equal(saved.current.levelId,51);assert.equal(saved.pendingResult,null);game.destroy();
 }
});
legacyTest('old 40-level completion, pending departure and mid-level replay preserve their proper destinations',()=>{
 const level40=catalog.levels[39];const old=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-31-40.json',import.meta.url))).candidates.at(-1);
 for(const variant of ['completed','pending','replay']){
  const save=saveForLevel(level40);save.reducedMotion=false;save.cleared[40]=true;save.independent[40]=true;save.hintUsed['37:1']=true;save.learned={turn:true,heavy:true,hold:true};save.current=null;
  if(variant==='pending'){save.current=newAttempt(level40);for(const step of old.referenceSteps)assert(applyLinkedStep(level40,save.current,step));save.pendingResult={levelId:40,first:true,independent:true};}
  if(variant==='replay')save.current=newAttempt(level40);
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createLegacyFixture({seed});
  if(game.getState().mode==='home'){assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],`继续第 ${variant==='replay'?40:41} 关`);click(h,game,'home-continue');}
  if(variant==='pending'){
   assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.postcardId,4);click(h,game,'journey-next');assert.equal(game.getState().mode,'travel');
   game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');click(h,game,'level-41');
  }
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,variant==='replay'?40:41);
  const saved=JSON.parse(seed.get(SAVE_KEY));assert.deepEqual(saved.cleared,save.cleared);assert.deepEqual(saved.independent,save.independent);assert.deepEqual(saved.learned,save.learned);assert.equal(saved.hintUsed['37:1'],true);game.destroy();
 }
});

legacyTest('production cabin artwork keeps both riders visible during rotation and shows their heavy badges',()=>{
 const {makeRenderer}=requireFromTest(path.join(root,'dist/render.js')),{createGame}=requireFromTest(path.join(root,'dist/controller.js'));
 const h=harness(),painted=[],skin={...catalog,ui:{...catalog.ui,creature:(...args)=>{painted.push({id:args[1].id,u:args[4]});return catalog.ui.creature(...args);}}};
 const save=saveForLevel(catalog.levels[41]);save.reducedMotion=false;
 const renderer=makeRenderer(h.canvas,{catalog:skin,touchOnly:true,viewport:()=>({width:390,height:844,pixelRatio:1})});
 loadRendererArt(renderer);
 const game=createGame({catalog:skin,renderer,storage:{getItem:()=>JSON.stringify(save),setItem(){}},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 game.action('continue');h.context.calls.length=0;game.advanceTime(0);
 assert(!Object.hasOwn(game.getState(),'linked'),'no standalone catalog mode in production');
 assert.equal(h.context.calls.filter(c=>c[0]==='fillText'&&c[1]==='重').length,2,'both boarded heavy badges must render');
 game.action('turn-cabin:0');painted.length=0;game.advanceTime(200);
 assert(game.getState().cabinMotion);
 const unit=game.getState().level.geometry.u;
 for(const id of ['D','F'])assert(game.getState().cabinMotion.carried.includes(id),id+' travels with the cabin');
 game.action('menu');game.action('rules');game.advanceTime(0);assert(h.context.calls.some(c=>c[0]==='fillText'&&c[1].includes('借舱转身')));game.destroy();
});
