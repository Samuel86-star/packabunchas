import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function departure(id,{replay=false}={}){
  const l=LEVELS[id-1],last=l.pieces.at(-1),placements=structuredClone(l.solution);delete placements[last.id];
  const saved=saveForLevel(l,{placements});saved.reducedMotion=false;saved.current.rotations[last.id]=0;
  if(replay)saved.cleared[id]=true;
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');
  dragPiece(f.h,f.game,last.id,l.solution[last.id],{advanceMs:0});return {...f,seed};
}

legacyTest('first chapter completion presents its postcard; replays return to the route',()=>{
  for(const [id,replay,mode,target] of [[12,false,'postcard',12],[12,true,'chapter',13],[24,false,'postcard',24],[24,true,'chapter',25],[30,false,'postcard',30],[30,true,'chapter',31]]){
    const {h,game}=departure(id,{replay});game.advanceTime(!replay?5400:3440);assert.equal(game.getState().mode,mode);assert.equal(game.getState().level.id,target);
    assert(!game.getState().buttons.some(b=>b.id==='next'));
    if(id===12&&!replay){assert(game.getState().postcardCelebration);assert.equal(game.getState().buttons.find(b=>b.id==='journey-next').label,'前往回声星');click(h,game,'journey-next');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');click(h,game,'level-13');assert.equal(game.getState().level.id,13);}
    if(id===30&&!replay){assert.equal(game.getState().buttons.find(b=>b.id==='journey-next').label,'前往转盘星');click(h,game,'journey-next');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,4);click(h,game,'level-31');assert.equal(game.getState().level.id,31);}
    if(replay)assert.equal(game.getState().completionReward,null);game.destroy();
  }
});

legacyTest('hiding and reloading at every departure phase preserves awards and the exact destination without replay',()=>{
  for(const id of [3,12])for(const at of [0,760,1490]){
    let f=departure(id);f.game.advanceTime(at);f.h.trigger('Hide');assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);
    const saved=JSON.parse(f.seed.get(SAVE_KEY));assert(saved.cleared[id]);assert.equal(saved.current.levelId,id===12?12:4);
    f.game.destroy();f={...createLegacyFixture({seed:f.seed}),seed:f.seed};
    assert.equal(f.game.getState().mode,id===12?'postcard':'home');assert.equal(f.game.getState().completionReward,null);assert.equal(f.game.getState().levelArrival,null);
    assert.equal(f.game.getState().journey.chapters[0].fragments.count,id/3);
    if(id!==12){click(f.h,f.game,'home-continue');assert.equal(f.game.getState().level.id,4);}
    assert.equal(f.h.frames.size,f.game.getState().ambient.active?1:0);f.game.destroy();
  }
});

legacyTest('route selection after fragment delivery enters the prepared puzzle without losing collection',()=>{
  const {h,game,seed}=departure(3);game.advanceTime(2880);
  assert.equal(game.getState().level.id,4);assert.equal(game.getState().mode,'chapter');assert(game.getState().completionReward.fragment);
  click(h,game,'level-4');assert.equal(game.getState().completionReward,null);
  const p=game.getState().pieces[0],[cx,cy]=p.cells[0],point={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
  touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);h.flushFrame();
  assert.equal(game.getState().selected,p.id);assert.equal(game.getState().levelArrival,null);assert.equal(game.getState().completionReward,null);game.advanceTime(700);assert.equal(game.getState().completionReward,null);
  while(game.getState().pieces[0].rotation!==0)click(h,game,'rotate');
  assert(dragPiece(h,game,p.id,LEVELS[3].solution[p.id]).valid);assert.deepEqual(JSON.parse(JSON.stringify(game.getState().pieces[0].placed)),LEVELS[3].solution[p.id]);
  assert.equal(JSON.parse(seed.get(SAVE_KEY)).current.levelId,4);assert.deepEqual(game.getState().progress.cleared,[1,2,3]);game.destroy();
});

legacyTest('a legacy chapter postcard keeps a later puzzle and its undo history when continuing',()=>{
  const saved=saveForLevel(LEVELS[17],{placements:{A:LEVELS[17].solution.A}});saved.current.history=[{placements:{},rotations:{...saved.current.rotations}}];
  saved.pendingResult={levelId:12,first:true,independent:true,stage:'postcard'};
  const {h,game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});assert.equal(game.getState().mode,'postcard');
  assert.equal(game.getState().buttons.find(b=>b.id==='journey-next').label,'继续第 18 关');click(h,game,'journey-next');
  assert.equal(game.getState().level.id,18);assert.deepEqual(game.getState().pieces[0].placed,LEVELS[17].solution.A);assert.equal(game.getState().undoCount,1);game.destroy();
});
