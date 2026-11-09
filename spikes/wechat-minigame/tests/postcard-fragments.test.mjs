import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createLegacyFixture,click,dragPiece,saveForLevel,root,requireFromTest,SAVE_KEY} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(id,{replay=false,reduced=false}={}){
  const l=LEVELS[id-1],last=l.pieces.at(-1),placements=JSON.parse(JSON.stringify(l.solution));delete placements[last.id];
  const save=saveForLevel(l,{placements});save.current.rotations[last.id]=0;save.current.assisted=true;save.reducedMotion=reduced;
  if(replay)save.cleared[id]=true;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');return {...f,seed,l,last};
}
const progress=game=>game.getState().journey.chapters[0].fragments;

legacyTest('fragment rewards are saved before departure and every milestone advances normally',()=>{
  for(const id of [3,6,9,12]){
    const {h,game,l,last,seed}=fixture(id);dragPiece(h,game,last.id,l.solution[last.id]);
    assert.equal(game.getState().mode,'launch');assert.equal(progress(game).count,id/3);
    assert(JSON.parse(seed.get(SAVE_KEY)).cleared[id]);
    game.advanceTime(2240);assert(game.getState().completionReward.fragment);
    assert.equal(game.getState().completionReward.count,id/3);
    assert(!game.getState().buttons.some(b=>b.id==='next'));
    if(id===12){assert.equal(game.getState().mode,'reward');assert.equal(game.getState().completionReward.friendLevel,null);game.advanceTime(2300);click(h,game,'journey-next');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');click(h,game,'level-13');}
    if(id!==12){assert.equal(game.getState().mode,'reward');game.advanceTime(240);assert.equal(game.getState().mode,'chapter');click(h,game,'level-'+(id+1));}
    assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,id+1);
    game.advanceTime(2600);assert.equal(h.frames.size,game.getState().ambient.active?1:0);
    click(h,game,'menu');returnHome(h,game);click(h,game,'home-album');
    click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard');
    assert(!game.getState().buttons.some(b=>b.id==='journey-next'),'browsing cannot advance the rescue');
    click(h,game,'scene-back');click(h,game,'page-home');click(h,game,'home-continue');
    assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,id+1);game.destroy();
  }
});

legacyTest('reload and background during departure keep fragments, while replay cannot grant them again',()=>{
  const f=fixture(6);dragPiece(f.h,f.game,f.last.id,f.l.solution[f.last.id]);f.h.trigger('Hide');f.game.destroy();
  const restored=createLegacyFixture({seed:f.seed});assert.equal(restored.game.getState().mode,'home');click(restored.h,restored.game,'home-continue');assert.equal(restored.game.getState().level.id,7);
  assert.equal(progress(restored.game).count,2);assert.equal(restored.game.getState().completionReward,null);assert.equal(restored.h.frames.size,restored.game.getState().ambient.active?1:0);restored.game.destroy();
  const replay=fixture(6,{replay:true,reduced:true});dragPiece(replay.h,replay.game,replay.last.id,replay.l.solution[replay.last.id]);replay.game.advanceTime(2400);
  assert.equal(progress(replay.game).count,2);assert.equal(replay.game.getState().level.id,7);assert.equal(replay.game.getState().completionReward,null);assert.equal(replay.h.frames.size,replay.game.getState().ambient.active?1:0);replay.game.destroy();
});

legacyTest('partial postcard browsing from album or route preserves an unfinished level and its history',()=>{
  const f=fixture(7);f.h.advanceTimers(0); // Persist the first presented challenge frame before comparing browsing.
  // Capture after leaving: dismissing settings before the new direct return
  // correctly resumes one 16ms play frame and checkpoints that elapsed time.
  click(f.h,f.game,'back');const before=f.seed.get(SAVE_KEY);returnHome(f.h,f.game);
  click(f.h,f.game,'home-album');click(f.h,f.game,'album-card-1');
  assert.equal(f.game.getState().mode,'postcard');assert.equal(progress(f.game).count,2);
  assert.deepEqual(f.game.getState().buttons.map(b=>b.id),['menu','page-home','scene-back']);
  click(f.h,f.game,'scene-back');click(f.h,f.game,'page-home');click(f.h,f.game,'home-route');click(f.h,f.game,'postcard');
  assert.equal(f.game.getState().mode,'postcard');click(f.h,f.game,'scene-back');assert.equal(f.game.getState().mode,'chapter');
  assert.equal(f.seed.get(SAVE_KEY),before);f.game.destroy();
});
