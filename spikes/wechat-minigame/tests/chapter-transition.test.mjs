import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function departure({reduced=false,replay=false,id=12}={}){
  const l=LEVELS[id-1],last=l.pieces.at(-1),placements=structuredClone(l.solution);delete placements[last.id];
  const save=saveForLevel(l,{placements});save.reducedMotion=reduced;save.current.rotations[last.id]=0;if(replay)save.cleared[id]=true;
  const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');
  dragPiece(f.h,f.game,last.id,l.solution[last.id],{advanceMs:0});return {...f,seed};
}

legacyTest('last fragment docks before the postcard unfolds, then travel arrives at an interactive Echo route',()=>{
  const f=departure(),{h,game,seed}=f;
  game.advanceTime(2399);assert.equal(game.getState().mode,'launch');game.advanceTime(1);
  assert.equal(game.getState().mode,'reward');assert.equal(game.getState().completionReward.count,4);
  assert.equal(game.getState().completionReward.friendLevel,null);
  game.advanceTime(1000);assert.equal(game.getState().mode,'reward');assert.equal(game.getState().buttons.find(b=>b.id==='reward-album').label,'收下明信片');
  game.advanceTime(359);assert.equal(game.getState().mode,'reward');game.advanceTime(1);
  assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().chapterTransition.kind,'postcard');assert(!game.getState().buttons.some(b=>b.id==='journey-next'));
  game.advanceTime(720);assert.equal(game.getState().buttons.find(b=>b.id==='journey-next').label,'前往回声星');assert.equal(h.frames.size,game.getState().ambient.active?1:0);
  assert(!h.context.calls.some(c=>c[0]==='fillText'&&c[1].includes('已收入旅途相册')));
  click(h,game,'journey-next');assert.equal(game.getState().mode,'travel');assert.equal(JSON.parse(seed.get(SAVE_KEY)).pendingResult.stage,'travel');
  game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,2);assert.equal(game.getState().chapterTransition.kind,'route');
  assert.equal(game.getState().buttons.find(b=>b.id==='level-13').label,'第 13 关 · 出发');
  click(h,game,'level-13');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,13);assert.equal(game.getState().chapterTransition,null);
  assert.equal(JSON.parse(seed.get(SAVE_KEY)).pendingResult,null);game.destroy();
});

legacyTest('every animation boundary keeps one RAF chain; guide is finite and route revisits stay still',()=>{
  const f=departure();for(let i=0;i<355;i++){f.h.flushFrame(16);assert(f.h.frames.size<=1);}
  assert.equal(f.game.getState().mode,'postcard');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);click(f.h,f.game,'journey-next');
  for(let i=0;i<280;i++){f.h.flushFrame(16);assert(f.h.frames.size<=1);}
  assert.equal(f.game.getState().mode,'chapter');assert.equal(f.game.getState().chapterTransition,null);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);
  click(f.h,f.game,'chapter-1');click(f.h,f.game,'chapter-2');assert.equal(f.game.getState().chapterTransition,null);assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
});

legacyTest('settings pause reveal and travel; any route touch dismisses the guide without blocking level selection',()=>{
  const f=departure();f.game.advanceTime(3900);click(f.h,f.game,'menu');const elapsed=f.game.getState().chapterTransition.elapsed;
  f.game.advanceTime(5000);assert.equal(f.game.getState().chapterTransition.elapsed,elapsed);click(f.h,f.game,'modal-dismiss');f.game.advanceTime(720);
  click(f.h,f.game,'journey-next');assert(!f.game.getState().buttons.some(b=>b.id==='menu'),'travel has only its skip control');
  click(f.h,f.game,'skip-travel');f.game.advanceTime(1100);
  touchPoint(f.h,f.game,'TouchStart',{x:380,y:400});touchPoint(f.h,f.game,'TouchEnd',{x:380,y:400});f.h.flushFrame();
  f.game.advanceTime(2900);assert.equal(f.game.getState().chapterTransition,null);click(f.h,f.game,'level-13');assert.equal(f.game.getState().level.id,13);f.game.destroy();
});

legacyTest('background and reload at collection, reveal, travel and arrival retain the reward without replay',()=>{
  for(const stage of ['receipt','postcard','travel','route']){
    const f=departure();f.game.advanceTime(3400);
    if(stage!=='receipt'){f.game.advanceTime(1080);if(['travel','route'].includes(stage))click(f.h,f.game,'journey-next');if(stage==='route')f.game.advanceTime(1320);}
    f.h.trigger('Hide');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
    const restored=createLegacyFixture({seed:f.seed});assert.equal(restored.game.getState().mode,['travel','route'].includes(stage)?'chapter':'postcard');
    assert.equal(restored.game.getState().chapterTransition,null);assert.equal(restored.game.getState().completionReward,null);assert.equal(restored.game.getState().journey.chapters[0].fragments.count,4);assert.equal(restored.h.frames.size,restored.game.getState().ambient.active?1:0);restored.game.destroy();
  }
});

legacyTest('reduced motion and replay avoid cinematic loops; new companion badge is consumed by viewing the roster',()=>{
  const f=departure({reduced:true});f.game.advanceTime(2400);assert.equal(f.game.getState().mode,'postcard');assert.equal(f.game.getState().chapterTransition,null);
  click(f.h,f.game,'journey-next');assert.equal(f.game.getState().mode,'chapter');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);
  assert(f.game.getState().journey.friends.find(f=>f.level===12).unread);click(f.h,f.game,'friends');
  assert.equal(f.game.getState().journey.selectedFriendLevel,12);assert.equal(f.game.getState().journey.chapterId,1);assert(!f.game.getState().journey.friends.find(f=>f.level===12).unread);
  assert.deepEqual(JSON.parse(f.seed.get(SAVE_KEY)).unreadFriends,{});f.game.destroy();
  const r=departure({replay:true});r.game.advanceTime(3500);assert.equal(r.game.getState().level.id,13);assert.equal(r.game.getState().completionReward,null);assert.equal(r.game.getState().chapterTransition,null);r.game.destroy();
});


legacyTest('Echo ending docks its own fourth piece, unfolds its postcard, then guides level 25 on Star Ring',()=>{
  const f=departure({id:24});f.game.advanceTime(2400);assert.equal(f.game.getState().mode,'reward');
  assert.equal(f.game.getState().completionReward.levelId,24);assert.equal(f.game.getState().completionReward.count,4);
  f.game.advanceTime(1359);assert.equal(f.game.getState().mode,'reward');f.game.advanceTime(1);assert.equal(f.game.getState().journey.postcardId,2);
  f.game.advanceTime(720);assert.equal(f.game.getState().buttons.find(b=>b.id==='journey-next').label,'前往星环星');
  click(f.h,f.game,'journey-next');f.game.advanceTime(800);
  assert(f.h.context.calls.some(c=>c[0]==='fillText'&&c[1]==='星环星'));
  assert(!f.game.getState().buttons.some(b=>b.id==='menu'));
  f.game.advanceTime(520);assert.equal(f.game.getState().journey.chapterId,3);assert.equal(f.game.getState().chapterTransition.targetLevel,25);
  assert(f.game.getState().buttons.filter(b=>b.id.startsWith('level-')).length>0);
  click(f.h,f.game,'level-25');assert.equal(f.game.getState().level.id,25);assert.equal(JSON.parse(f.seed.get(SAVE_KEY)).pendingResult,null);f.game.destroy();
});
legacyTest('Echo collection and travel recover at each checkpoint without animation replay or duplicate awards',()=>{
  for(const stage of ['launch','receipt','postcard','travel','route']){
    const f=departure({id:24});
    if(stage!=='launch')f.game.advanceTime(3400);
    if(['postcard','travel','route'].includes(stage))f.game.advanceTime(1080);
    if(['travel','route'].includes(stage))click(f.h,f.game,'journey-next');
    if(stage==='route')f.game.advanceTime(1320);
    f.h.trigger('Hide');f.game.destroy();const g=createLegacyFixture({seed:f.seed});
    assert.equal(g.game.getState().mode,['travel','route'].includes(stage)?'chapter':'postcard');
    assert.equal(g.game.getState().journey.chapters[1].fragments.count,4);assert.equal(g.game.getState().completionReward,null);assert.equal(g.game.getState().chapterTransition,null);assert.equal(g.h.frames.size,g.game.getState().ambient.active?1:0);g.game.destroy();
  }
  for(const reduced of [false,true]){const f=departure({id:24,replay:true,reduced});f.game.advanceTime(4700);assert.equal(f.game.getState().level.id,25);assert.equal(f.game.getState().mode,'chapter');assert.equal(f.game.getState().completionReward,null);f.game.destroy();}
});
