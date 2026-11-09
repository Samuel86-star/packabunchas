import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function departure({reduced=false}={}){
  const level=LEVELS[5],last=level.pieces.at(-1),placements=structuredClone(level.solution);delete placements[last.id];
  const saved=saveForLevel(level,{placements});saved.reducedMotion=reduced;saved.current.rotations[last.id]=0;
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');
  dragPiece(f.h,f.game,last.id,level.solution[last.id],{advanceMs:0});return {...f,seed};
}

legacyTest('sixth level shows its fragment after departure, then returns to the route while delivering it to the album',()=>{
  const {h,game,seed}=departure();game.advanceTime(2399);assert.equal(game.getState().mode,'launch');assert.equal(game.getState().completionReward,null);
  game.advanceTime(1);assert.equal(game.getState().mode,'reward');assert.equal(game.getState().level.id,6);
  assert.equal(game.getState().completionReward.count,2);assert.equal(JSON.parse(seed.get(SAVE_KEY)).cleared[6],true);
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['menu','reward-album']);
  game.advanceTime(480);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().level.id,7);assert.equal(game.getState().levelArrival,null);
  assert(game.getState().buttons.some(b=>b.id==='postcard'));assert(game.getState().buttons.some(b=>b.id==='level-7'),'route remains interactive during transfer');
  game.advanceTime(520);assert(game.getState().completionReward);game.advanceTime(180);
  assert.equal(game.getState().completionReward,null);assert(game.getState().buttons.some(b=>b.id==='level-7'));assert.equal(h.frames.size,game.getState().ambient.active?1:0);
  assert.equal(game.getState().journey.chapters[0].fragments.count,2);game.destroy();
});

legacyTest('album receipt opens the real collection from either phase and returns to the route with the next puzzle saved',()=>{
  for(const at of [2600,3100]){
    const {h,game,seed}=departure();game.advanceTime(at);
    const before=game.getState().pieces;
    if(at===2600){
      click(h,game,'reward-album');assert.equal(game.getState().mode,'album');assert.equal(game.getState().level.id,7);
      const saved=seed.get(SAVE_KEY);
      assert.equal(game.getState().buttons.find(b=>b.id==='album-return').label,'返回航线');
      click(h,game,'album-card-1');click(h,game,'scene-back');click(h,game,'album-return');
      assert.equal(seed.get(SAVE_KEY),saved);
    }else{click(h,game,'postcard');assert.equal(game.getState().mode,'postcard');click(h,game,'scene-back');game.advanceTime(1200);}
    assert.equal(game.getState().mode,'chapter');
    assert.equal(JSON.parse(seed.get(SAVE_KEY)).current.levelId,7);
    assert.equal(game.getState().completionReward,null);game.destroy();
  }
});

legacyTest('settings pause collection and hiding during either phase resumes level seven without replaying or duplicating fragments',()=>{
  for(const at of [2600,3100]){
    const f=departure();f.game.advanceTime(at);click(f.h,f.game,'menu');const elapsed=f.game.getState().completionReward.elapsed;
    f.game.advanceTime(4000);assert.equal(f.game.getState().completionReward.elapsed,elapsed);click(f.h,f.game,'modal-dismiss');
    f.h.trigger('Hide');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
    const restored=createLegacyFixture({seed:f.seed});assert.equal(restored.game.getState().mode,'home');click(restored.h,restored.game,'home-continue');
    assert.equal(restored.game.getState().level.id,7);assert.equal(restored.game.getState().completionReward,null);
    assert.equal(restored.game.getState().journey.chapters[0].fragments.count,2);assert.equal(restored.h.frames.size,restored.game.getState().ambient.active?1:0);restored.game.destroy();
  }
  const f=departure({reduced:true});f.game.advanceTime(2400);assert.equal(f.game.getState().mode,'chapter');assert.equal(f.game.getState().level.id,7);
  assert.notEqual(f.game.getState().completionReward?.kind,'fragment-transfer');assert(f.game.getState().buttons.some(b=>b.id==='level-7'));f.game.destroy();
});

legacyTest('natural frame ticks keep one cancellable animation chain across departure, reward and next-level entry',()=>{
  const {h,game}=departure();let sawReward=false,sawNext=false;
  for(let i=0;i<280;i++){
    h.flushFrame(16);const s=game.getState();
    sawReward||=s.mode==='reward';sawNext||=s.mode==='chapter'&&s.level.id===7;
    assert(h.frames.size<=1,`one animation chain at ${s.mode}/${s.level.id}, found ${h.frames.size}`);
  }
  assert(sawReward&&sawNext);assert.equal(game.getState().completionReward,null);assert.equal(h.frames.size,game.getState().ambient.active?1:0);game.destroy();
  const f=departure();for(let i=0;i<183;i++)f.h.flushFrame(16);
  assert.equal(f.game.getState().level.id,7);assert(f.game.getState().completionReward);
  f.h.trigger('Hide');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0,'backgrounding cancels every scheduled callback');f.game.destroy();
});
