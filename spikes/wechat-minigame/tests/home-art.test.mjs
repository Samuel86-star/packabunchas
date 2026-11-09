import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createFixture,createLegacyFixture,click,selectFriend,dragPiece,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));



test('starting or opening settings immediately interrupts arrival without changing progress',()=>{
  for(const control of ['home-continue','menu']){
    const {h,game}=createFixture();h.flushFrame();
    game.advanceTime(80);assert(game.getState().homeArrival);
    const pieces=game.getState().pieces;click(h,game,control);
    assert.equal(game.getState().homeArrival,null);
    assert.deepEqual(game.getState().pieces,pieces);
    if(control==='menu'){assert.equal(game.getState().modal,'menu');click(h,game,'modal-dismiss');}
    else assert.equal(game.getState().mode,'play');
    assert.equal(h.frames.size,game.getState().ambient.active?1:0);game.destroy();
  }
});

test('backgrounding and reduced motion settle home without replay or lingering frames',()=>{
  const {h,game}=createFixture();h.flushFrame();
  game.advanceTime(160);h.trigger('Hide');assert.equal(h.frames.size,game.getState().ambient.active?1:0);assert.equal(game.getState().homeArrival,null);
  h.trigger('Show');h.flushFrame();assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,game.getState().ambient.active?1:0);game.destroy();
  const reduced=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saveForLevel(LEVELS[0]))]])});
  for(const image of reduced.h.images)image.onload?.();reduced.h.flushFrame();
  assert.equal(reduced.game.getState().homeArrival,null);assert.equal(reduced.h.frames.size,reduced.game.getState().ambient.active?1:0);reduced.game.destroy();
});



legacyTest('new players enter from home; browsing friends and settings returns without starting over',()=>{
  const {h,game}=createLegacyFixture();
  assert.equal(game.getState().mode,'home');
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],'开始救援');
  assert(!game.getState().buttons.find(b=>b.id==='home-album').disabled);
  click(h,game,'home-album');assert(!game.getState().buttons.find(b=>b.id==='album-card-1').disabled);click(h,game,'page-home');
  click(h,game,'home-friends');click(h,game,'page-home');assert.equal(game.getState().mode,'home');
  click(h,game,'menu');assert(!game.getState().buttons.some(b=>b.id==='modal-restart'));
  click(h,game,'modal-dismiss');click(h,game,'home-continue');
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().modal,null);
  dragPiece(h,game,'A',LEVELS[0].solution.A);
  click(h,game,'menu');returnHome(h,game);
  assert.equal(game.getState().mode,'home');
  click(h,game,'home-continue');assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
  game.destroy();
});

legacyTest('resume via home retains undo, assistance and the revealed hint across restart',()=>{
  const seed=new Map();let f=createLegacyFixture({seed});
  click(f.h,f.game,'home-continue');click(f.h,f.game,'hint');click(f.h,f.game,'modal-use-hint');
  dragPiece(f.h,f.game,'A',LEVELS[0].solution.A);
  const before=f.game.getState();f.game.destroy();
  f=createLegacyFixture({seed});assert.equal(f.game.getState().mode,'home');click(f.h,f.game,'home-continue');
  const after=f.game.getState();
  assert.deepEqual(after.pieces,before.pieces);assert.deepEqual(after.hint,before.hint);
  assert.equal(after.undoCount,before.undoCount);assert(after.hintUsed&&after.assisted);assert.equal(after.modal,null);
  f.game.destroy();
});

legacyTest('home names and enters the next puzzle instead of restoring a completed journey scene',()=>{
  for(const [id,stage]of [[2,undefined],[12,undefined],[12,'postcard'],[16,'arrival']]){
    const saved=saveForLevel(LEVELS[id-1],{placements:LEVELS[id-1].solution});
    saved.cleared[id]=true;saved.pendingResult={levelId:id,first:true,independent:true,...(stage?{stage}:{})};
    const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]);
    let f=createLegacyFixture({seed});assert.equal(f.game.getState().mode,id===12?'postcard':'chapter');
    click(f.h,f.game,'menu');returnHome(f.h,f.game);
    assert.equal(f.game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],`继续第 ${String(id+1).padStart(2,'0')} 关`);
    assert(f.h.context.calls.some(c=>c[0]==='fillText'&&String(c[1]).includes(id>=12?'回声星':'薄荷星')));
    assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).pendingResult,id===12?{...saved.pendingResult,stage:'route'}:null);
    f.game.destroy();f=createLegacyFixture({seed});assert.equal(f.game.getState().mode,id===12?'chapter':'home');
    if(id===12){click(f.h,f.game,'menu');returnHome(f.h,f.game);}click(f.h,f.game,'home-continue');
    assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,id+1);
    assert.equal(JSON.parse(seed.get(SAVE_KEY)).pendingResult,null);
    assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).cleared,saved.cleared);
    f.game.destroy();f=createLegacyFixture({seed});assert.equal(f.game.getState().mode,'home');click(f.h,f.game,'home-continue');
    assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,id+1);f.game.destroy();
  }
});

legacyTest('a completed level-30 result migrates the old ledger and continues at level 31',()=>{
  const {h,game}=resultFixture({id:30});click(h,game,'menu');returnHome(h,game);
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],'继续第 31 关');
  click(h,game,'home-continue');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,31);
  assert.deepEqual(game.getState().progress.cleared,Array.from({length:30},(_,i)=>i+1));game.destroy();
});

test('after all 60 production levels home leads to the completed route, while an unfinished replay still resumes',()=>{
  for(const replay of [false,true]){
    const saved=saveForLevel(LEVELS[17]);for(let i=1;i<=60;i++)saved.cleared[i]=true;
    saved.current=replay?saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}}).current:null;
    const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
    assert.equal(game.getState().mode,'home');click(h,game,'home-continue');
    assert.equal(game.getState().mode,replay?'play':'chapter');
    if(replay)assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
    if(!replay){assert.equal(game.getState().journey.chapterId,6);click(h,game,'level-60');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,60);}
    game.destroy();
  }
});



test('home settings follows the native capsule and remains touchable above the content inset',()=>{
  for(const [menuButton,deviceInfo,center] of [[{top:51,bottom:83,height:32,left:330,right:418,width:88},undefined,67],[{},undefined,69],[{},{platform:'devtools',model:'iPhone 12/13 Pro Max'},60]]){
    const {h,game}=createFixture({windowInfo:{windowWidth:428,windowHeight:926,pixelRatio:3,statusBarHeight:47,safeArea:{top:47,left:0,right:428,bottom:892}},menuButton,deviceInfo});
    const v=game.getViewport(),settings=game.getState().buttons.find(b=>b.id==='menu');
    const top=v.offsetY+settings.y*v.scale,bottom=top+settings.h*v.scale;
    const expectedTop=Math.max(v.navigation.top,Math.min(center-22,v.insetTop-44));
    assert(Math.abs(top-expectedTop)<.01,'touch row follows the capsule while clearing the status bar');
    assert(top>=47,'navigation never enters the status bar');
    assert(top>=v.navigation.top);assert(bottom<=v.insetTop);assert(settings.h*v.scale>=44-.01);
    click(h,game,'menu');assert.equal(game.getState().modal,'menu');
    click(h,game,'modal-dismiss');assert.equal(game.getState().mode,'home');
    const cta=game.getState().buttons.find(b=>b.id==='home-continue'),route=game.getState().buttons.find(b=>b.id==='home-route');
    assert((route.y-cta.y-cta.h)*v.scale>=24,'separate primary rescue from collection entries');
    click(h,game,'home-album');assert.equal(game.getState().mode,'album');click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard','uncollected postcard opens its milestone preview');click(h,game,'scene-back');click(h,game,'page-home');
    click(h,game,'home-route');assert.equal(game.getState().mode,'chapter');
    game.destroy();
  }
});

legacyTest('direct play return retains placements, undo and used help',()=>{
  const {h,game}=createLegacyFixture({windowInfo:{windowWidth:428,windowHeight:926,pixelRatio:3,safeArea:{top:47,left:0,right:428,bottom:892}},menuButton:{top:51,bottom:83,height:32}});
  click(h,game,'home-continue');
  const settings=game.getState().buttons.find(b=>b.id==='menu'),v=game.getViewport();
  assert(game.getState().buttons.some(b=>b.id==='back'));
  assert(v.offsetY+settings.y*v.scale<=51&&v.offsetY+(settings.y+settings.h)*v.scale>=83);
  click(h,game,'hint');click(h,game,'modal-use-hint');
  dragPiece(h,game,'A',LEVELS[0].solution.A);const before=game.getState();
  click(h,game,'menu');assert(!game.getState().buttons.some(b=>b.piece));
  click(h,game,'modal-dismiss');assert.deepEqual(game.getState().pieces,before.pieces);
  click(h,game,'back');assert.equal(game.getState().mode,'chapter');
  click(h,game,'level-1');const after=game.getState();
  assert.equal(after.mode,'play');assert.deepEqual(after.pieces,before.pieces);
  assert.deepEqual(after.hint,before.hint);assert.equal(after.undoCount,before.undoCount);
  assert(after.hintUsed&&after.assisted);
  click(h,game,'undo');assert.equal(game.getState().pieces[0].placed,null);
  game.destroy();
});

test('album previews unearned postcards without granting progress or rewards',()=>{
  const {h,game}=createFixture();
  click(h,game,'home-album');assert.equal(game.getState().mode,'album');
  assert(!game.getState().buttons.find(b=>b.id==='album-card-1').disabled);click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.chapters[0].fragments.count,0);assert.equal(game.getState().journey.chapters[0].complete,false);click(h,game,'scene-back');
  assert(!game.getState().buttons.find(b=>b.id==='album-card-2').disabled);assert(!game.getState().buttons.find(b=>b.id==='album-card-3').disabled);
  click(h,game,'page-home');assert.equal(game.getState().mode,'home');assert.deepEqual(game.getState().progress.cleared,[]);
  game.destroy();
});

legacyTest('album and selectable companion memories preserve an ongoing later rescue and pending outcomes',()=>{
  const saved=saveForLevel(LEVELS[17],{placements:{A:LEVELS[17].solution.A},hintUsed:{'18:1':true}});
  const {h,game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  click(h,game,'home-continue');const before=game.getState();
  click(h,game,'menu');returnHome(h,game);click(h,game,'home-album');
  assert(!game.getState().buttons.find(b=>b.id==='album-card-1').disabled);assert(!game.getState().buttons.find(b=>b.id==='album-card-2').disabled);assert(!game.getState().buttons.find(b=>b.id==='album-card-3').disabled);
  click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard');click(h,game,'scene-back');assert.equal(game.getState().mode,'album');
  click(h,game,'page-home');click(h,game,'home-friends');selectFriend(h,game,8);assert.equal(game.getState().journey.selectedFriendLevel,8);
  selectFriend(h,game,16);click(h,game,'memory-16');click(h,game,'journey-next');assert.equal(game.getState().mode,'friends');
  click(h,game,'page-home');click(h,game,'home-continue');assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().undoCount,before.undoCount);assert(game.getState().hintUsed);
  game.destroy();
  const pending=saveForLevel(LEVELS[11],{placements:LEVELS[11].solution});pending.cleared[12]=true;pending.pendingResult={levelId:12,first:true,independent:true};
  const f=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(pending)]])});click(f.h,f.game,'menu');returnHome(f.h,f.game);click(f.h,f.game,'home-album');click(f.h,f.game,'album-card-1');click(f.h,f.game,'scene-back');click(f.h,f.game,'page-home');click(f.h,f.game,'home-continue');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,13);f.game.destroy();
});

function resultFixture({id=2,reduced=false,...options}={}){
  const saved=saveForLevel(LEVELS[id-1],{placements:LEVELS[id-1].solution});
  for(let i=1;i<=id;i++)saved.cleared[i]=true;
  saved.pendingResult={levelId:id,first:true,independent:true};saved.reducedMotion=reduced;
  return createLegacyFixture({...options,seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
}

legacyTest('legacy completed results prepare the next puzzle on the route without replaying departure or adding a next button',()=>{
  const {h,game}=resultFixture();for(const image of h.images)image.onload?.();h.flushFrame();
  assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().level.id,3);
  assert(!game.getState().buttons.some(b=>b.id==='next'));assert.equal(game.getState().completionReward,null);assert(game.getState().ambient.active);assert.equal(h.frames.size,1);
  click(h,game,'menu');returnHome(h,game);click(h,game,'home-continue');
  assert.equal(game.getState().mode,'play');assert.equal(h.frames.size,1);assert.equal(game.getState().level.id,3);game.destroy();
});

function launchFixture(reduced=false){
  const saved=saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}});saved.reducedMotion=reduced;
  const f=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  for(const image of f.h.images)image.onload?.();f.h.flushFrame();
  click(f.h,f.game,'home-continue');dragPiece(f.h,f.game,'B',LEVELS[0].solution.B);return f;
}

legacyTest('loaded cargo celebrates for 2.4 seconds before returning to the route',()=>{
  const {h,game}=launchFixture();
  for(const at of [400,1000,1800,2300]){
    game.advanceTime(at-game.getState().launchTime);const s=game.getState();
    assert.equal(s.mode,'launch');assert(!s.buttons.some(b=>b.id==='next'));
    assert.deepEqual(s.progress.cleared,[1],'progress is committed before departure');
  }
  game.advanceTime(100);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().level.id,2);
  assert.deepEqual(game.getState().pageTransition,{elapsed:0,duration:160},'launch hands off through a short fade');
  assert(!game.getState().buttons.some(b=>b.id==='next'));assert.equal(game.getState().levelArrival,null);
  game.advanceTime(240);assert.equal(game.getState().pageTransition,null);assert.equal(game.getState().levelArrival,null);assert(game.getState().ambient.active);assert.equal(h.frames.size,1);game.destroy();
});

legacyTest('departure can be skipped or paused; hidden and reduced motion do not replay it',()=>{
  for(const scenario of ['skip','menu','hidden','reduced']){
    const {h,game}=launchFixture(scenario==='reduced');game.advanceTime(200);
    if(scenario==='skip')click(h,game,'skip');
    if(scenario==='menu'){
      click(h,game,'menu');const at=game.getState().launchTime;
      game.advanceTime(4000);assert.equal(game.getState().mode,'launch');assert.equal(game.getState().launchTime,at);
      click(h,game,'modal-dismiss');game.advanceTime(2400);
    }
    if(scenario==='hidden'){h.trigger('Hide');h.trigger('Show');h.flushFrame();}
    if(scenario==='reduced')game.advanceTime(3000);
    assert.equal(game.getState().mode,'chapter',scenario);assert.equal(game.getState().level.id,2);game.advanceTime(320);assert.equal(h.frames.size,scenario==='reduced'?0:1,scenario);assert.equal(game.getState().levelArrival,null);
    assert.deepEqual(game.getState().progress.cleared,[1]);game.destroy();
  }
});

legacyTest('completion routes to first postcard, next puzzle or route and retains actual save errors',()=>{
  for(const [id,target]of [[12,'postcard'],[16,'chapter'],[18,'chapter'],[24,'postcard'],[30,'postcard']]){
    const {h,game}=resultFixture({id});assert.equal(game.getState().mode,target);if(id===16)assert.equal(game.getState().level.id,17);game.destroy();
  }
  const {h,game}=resultFixture({storageWriteFails:true});
  click(h,game,'menu');click(h,game,'modal-sound');click(h,game,'modal-dismiss');
  assert(game.getState().saveWarning);assert(h.context.calls.some(c=>c[0]==='fillText'&&c[1]===game.getState().saveWarning));
  game.destroy();
});


legacyTest('new companions are announced during automatic continuation and stay in the roster',()=>{
  for(const id of [4,8,12,16,19,25]){
    const level=LEVELS[id-1],last=level.pieces.at(-1),placements=structuredClone(level.solution);delete placements[last.id];
    const saved=saveForLevel(level,{placements});saved.reducedMotion=false;saved.current.rotations[last.id]=0;
    const {h,game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});click(h,game,'home-continue');
    dragPiece(h,game,last.id,level.solution[last.id],{advanceMs:0});game.advanceTime(2640);
    assert.equal(game.getState().completionReward.friendLevel,id===12?null:id);assert.equal(game.getState().mode,id===12?'reward':'chapter');
    assert(!game.getState().buttons.some(b=>['next','result-friends'].includes(b.id)));
    assert(game.getState().journey.friends.some(f=>f.level===id));game.advanceTime(2500);assert.equal(game.getState().completionReward,null);assert.equal(h.frames.size,game.getState().ambient.active?1:0,'only the ambient sky keeps a frame chain');
    click(h,game,'menu');returnHome(h,game);click(h,game,'home-friends');selectFriend(h,game,id);
    assert.equal(game.getState().journey.selectedFriendLevel,id);game.destroy();
  }
  const saved=saveForLevel(LEVELS[3],{placements:LEVELS[3].solution});saved.cleared[4]=true;saved.pendingResult={levelId:4,first:false,independent:true};
  const {game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().completionReward,null);game.destroy();
});
