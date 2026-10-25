import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createFixture,click,selectFriend,dragPiece,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));

test('home arrival waits without polling, runs once when ship is ready and then becomes idle',()=>{
  const {h,game}=createFixture(),before=game.getState().buttons;
  assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,0);
  const ship=h.images.find(image=>image.src.endsWith('/ship.png'));
  ship.onload();h.flushFrame();
  assert.equal(game.getState().homeArrival.progress,0);assert.equal(h.frames.size,1);
  game.advanceTime(480);assert.equal(game.getState().homeArrival.progress,.5);
  assert.deepEqual(game.getState().buttons,before,'entrance never moves or hides touch targets');
  game.advanceTime(480);assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,0);
  click(h,game,'home-album');click(h,game,'album-return');
  assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,0,'returning does not replay arrival');
  game.destroy();
});

test('starting or opening settings immediately interrupts arrival without changing progress',()=>{
  for(const control of ['home-continue','menu']){
    const {h,game}=createFixture();h.images.find(image=>image.src.endsWith('/ship.png')).onload();h.flushFrame();
    game.advanceTime(80);assert(game.getState().homeArrival);
    const pieces=game.getState().pieces;click(h,game,control);
    assert.equal(game.getState().homeArrival,null);
    assert.deepEqual(game.getState().pieces,pieces);
    if(control==='menu'){assert.equal(game.getState().modal,'menu');click(h,game,'modal-dismiss');}
    else assert.equal(game.getState().mode,'play');
    assert.equal(h.frames.size,0);game.destroy();
  }
});

test('backgrounding and reduced motion settle home without replay or lingering frames',()=>{
  const {h,game}=createFixture();h.images.find(image=>image.src.endsWith('/ship.png')).onload();h.flushFrame();
  game.advanceTime(160);h.trigger('Hide');assert.equal(h.frames.size,0);assert.equal(game.getState().homeArrival,null);
  h.trigger('Show');h.flushFrame();assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,0);game.destroy();
  const reduced=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saveForLevel(LEVELS[0]))]])});
  for(const image of reduced.h.images)image.onload();reduced.h.flushFrame();
  assert.equal(reduced.game.getState().homeArrival,null);assert.equal(reduced.h.frames.size,0);reduced.game.destroy();
});

test('late or failed ship artwork never starts an entrance over gameplay',()=>{
  const {h,game}=createFixture();click(h,game,'home-continue');
  for(const image of h.images)image.onload();h.flushFrame();
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().homeArrival,null);assert.equal(h.frames.size,0);
  click(h,game,'menu');click(h,game,'modal-home');assert.equal(game.getState().homeArrival,null);game.destroy();
  const failed=createFixture();failed.h.images.find(image=>image.src.endsWith('/ship.png')).onerror();failed.h.flushFrame();
  assert.equal(failed.game.getState().homeArrival,null);assert.equal(failed.h.frames.size,0);
  click(failed.h,failed.game,'home-continue');assert.equal(failed.game.getState().mode,'play');failed.game.destroy();
});

test('new players enter from home; browsing friends and settings returns without starting over',()=>{
  const {h,game}=createFixture();
  assert.equal(game.getState().mode,'home');
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label,'开始救援');
  assert(!game.getState().buttons.find(b=>b.id==='home-album').disabled);
  click(h,game,'home-album');assert(!game.getState().buttons.find(b=>b.id==='album-card-1').disabled);click(h,game,'album-return');
  click(h,game,'home-friends');click(h,game,'return');assert.equal(game.getState().mode,'home');
  click(h,game,'menu');assert(!game.getState().buttons.some(b=>b.id==='modal-restart'));
  click(h,game,'modal-dismiss');click(h,game,'home-continue');
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().modal,null);
  dragPiece(h,game,'A',LEVELS[0].solution.A);
  click(h,game,'menu');click(h,game,'modal-home');
  assert.equal(game.getState().mode,'home');
  click(h,game,'home-continue');assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
  game.destroy();
});

test('resume via home retains undo, assistance and the revealed hint across restart',()=>{
  const seed=new Map();let f=createFixture({seed});
  click(f.h,f.game,'home-continue');click(f.h,f.game,'hint');click(f.h,f.game,'modal-use-hint');
  dragPiece(f.h,f.game,'A',LEVELS[0].solution.A);
  const before=f.game.getState();f.game.destroy();
  f=createFixture({seed});assert.equal(f.game.getState().mode,'home');click(f.h,f.game,'home-continue');
  const after=f.game.getState();
  assert.deepEqual(after.pieces,before.pieces);assert.deepEqual(after.hint,before.hint);
  assert.equal(after.undoCount,before.undoCount);assert(after.hintUsed&&after.assisted);assert.equal(after.modal,null);
  f.game.destroy();
});

test('home names and enters the next puzzle instead of restoring a completed journey scene',()=>{
  for(const [id,stage]of [[2,undefined],[12,undefined],[12,'postcard'],[16,'arrival']]){
    const saved=saveForLevel(LEVELS[id-1],{placements:LEVELS[id-1].solution});
    saved.cleared[id]=true;saved.pendingResult={levelId:id,first:true,independent:true,...(stage?{stage}:{})};
    const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]);
    let f=createFixture({seed});assert.equal(f.game.getState().mode,id===12?'postcard':'play');
    click(f.h,f.game,'menu');click(f.h,f.game,'modal-home');
    assert.equal(f.game.getState().buttons.find(b=>b.id==='home-continue').label,`继续第 ${String(id+1).padStart(2,'0')} 关`);
    assert(f.h.context.calls.some(c=>c[0]==='fillText'&&c[1]===(id>=12?'回声星':'薄荷星')));
    assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).pendingResult,id===12?{...saved.pendingResult,stage:'postcard'}:null);
    f.game.destroy();f=createFixture({seed});assert.equal(f.game.getState().mode,id===12?'postcard':'home');
    if(id===12){click(f.h,f.game,'menu');click(f.h,f.game,'modal-home');}click(f.h,f.game,'home-continue');
    assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,id+1);
    assert.equal(JSON.parse(seed.get(SAVE_KEY)).pendingResult,null);
    assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).cleared,saved.cleared);
    f.game.destroy();f=createFixture({seed});assert.equal(f.game.getState().mode,'home');click(f.h,f.game,'home-continue');
    assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,id+1);f.game.destroy();
  }
});

test('a completed level-30 result migrates the old ledger and continues at level 31',()=>{
  const {h,game}=resultFixture({id:30});click(h,game,'menu');click(h,game,'modal-home');
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label,'继续第 31 关');
  click(h,game,'home-continue');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,31);
  assert.deepEqual(game.getState().progress.cleared,Array.from({length:30},(_,i)=>i+1));game.destroy();
});

test('after all 60 production levels home leads to the six-star overview, while an unfinished replay still resumes',()=>{
  for(const replay of [false,true]){
    const saved=saveForLevel(LEVELS[17]);for(let i=1;i<=60;i++)saved.cleared[i]=true;
    saved.current=replay?saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}}).current:null;
    const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
    assert.equal(game.getState().mode,'home');click(h,game,'home-continue');
    assert.equal(game.getState().mode,replay?'play':'galaxy');
    if(replay)assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
    if(!replay){assert.equal(game.getState().journey.chapterId,6);click(h,game,'star-6');click(h,game,'level-60');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,60);}
    game.destroy();
  }
});

test('failed layers keep controls available, retry only failed images and do not restart a move',()=>{
  const {h,game}=createFixture();
  const [space,logo,ship,hull]=h.images;
  for(const image of h.images.slice(4))image.onload();
  space.onerror();logo.onload();ship.onload();hull.onload();h.flushFrame();
  assert.equal(game.getState().art.space,'failed');
  click(h,game,'home-continue');dragPiece(h,game,'A',LEVELS[0].solution.A);
  const before=game.getState().pieces;
  click(h,game,'menu');const count=h.images.length;click(h,game,'modal-retry-art');
  assert.equal(h.images.length,count+1);assert.equal(h.images.at(-1).src,'assets/art/p1/space.png');
  h.images.at(-1).onload();h.flushFrame();
  assert.equal(game.getState().art.space,'ready');assert.deepEqual(game.getState().pieces,before);
  assert(!game.getState().buttons.some(b=>b.id==='modal-retry-art'));
  click(h,game,'modal-dismiss');game.advanceTime(1500);assert.equal(h.frames.size,0);
  game.destroy();assert.equal(hull.onload,null);
});

test('home settings follows the native capsule and remains touchable above the content inset',()=>{
  for(const [menuButton,deviceInfo,center] of [[{top:51,bottom:83,height:32,left:330,right:418,width:88},undefined,67],[{},undefined,69],[{},{platform:'devtools',model:'iPhone 12/13 Pro Max'},60]]){
    const {h,game}=createFixture({windowInfo:{windowWidth:428,windowHeight:926,pixelRatio:3,statusBarHeight:47,safeArea:{top:47,left:0,right:428,bottom:892}},menuButton,deviceInfo});
    const v=game.getViewport(),settings=game.getState().buttons.find(b=>b.id==='menu');
    const top=v.offsetY+settings.y*v.scale,bottom=top+settings.h*v.scale;
    assert(top<=center-16&&bottom>=center+16,'touch area contains the capsule-aligned artwork');
    assert(top>=v.navigation.top);assert(bottom<=v.insetTop);assert(settings.h*v.scale>=44-.01);
    click(h,game,'menu');assert.equal(game.getState().modal,'menu');
    click(h,game,'modal-dismiss');assert.equal(game.getState().mode,'home');
    const cta=game.getState().buttons.find(b=>b.id==='home-continue'),route=game.getState().buttons.find(b=>b.id==='home-route');
    assert((route.y-cta.y-cta.h)*v.scale>=48,'separate primary rescue from collection entries');
    click(h,game,'home-album');assert.equal(game.getState().mode,'album');click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard','uncollected postcard opens its milestone preview');click(h,game,'scene-back');click(h,game,'album-return');
    click(h,game,'home-route');assert.equal(game.getState().mode,'chapter');
    game.destroy();
  }
});

test('play settings replaces back; route and resume retain placements, undo and used help',()=>{
  const {h,game}=createFixture({windowInfo:{windowWidth:428,windowHeight:926,pixelRatio:3,safeArea:{top:47,left:0,right:428,bottom:892}},menuButton:{top:51,bottom:83,height:32}});
  click(h,game,'home-continue');
  const settings=game.getState().buttons.find(b=>b.id==='menu'),v=game.getViewport();
  assert(!game.getState().buttons.some(b=>b.id==='back'));
  assert(v.offsetY+settings.y*v.scale<=51&&v.offsetY+(settings.y+settings.h)*v.scale>=83);
  click(h,game,'hint');click(h,game,'modal-use-hint');
  dragPiece(h,game,'A',LEVELS[0].solution.A);const before=game.getState();
  click(h,game,'menu');assert(!game.getState().buttons.some(b=>b.piece));
  click(h,game,'modal-dismiss');assert.deepEqual(game.getState().pieces,before.pieces);
  click(h,game,'menu');click(h,game,'modal-chapter');assert.equal(game.getState().mode,'chapter');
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
  click(h,game,'album-return');assert.equal(game.getState().mode,'home');assert.deepEqual(game.getState().progress.cleared,[]);
  game.destroy();
});

test('album and selectable companion memories preserve an ongoing later rescue and pending outcomes',()=>{
  const saved=saveForLevel(LEVELS[17],{placements:{A:LEVELS[17].solution.A},hintUsed:{'18:1':true}});
  const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  click(h,game,'home-continue');const before=game.getState();
  click(h,game,'menu');click(h,game,'modal-home');click(h,game,'home-album');
  assert(!game.getState().buttons.find(b=>b.id==='album-card-1').disabled);assert(!game.getState().buttons.find(b=>b.id==='album-card-2').disabled);assert(!game.getState().buttons.find(b=>b.id==='album-card-3').disabled);
  click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard');click(h,game,'scene-back');assert.equal(game.getState().mode,'album');
  click(h,game,'album-return');click(h,game,'home-friends');selectFriend(h,game,8);assert.equal(game.getState().journey.selectedFriendLevel,8);
  selectFriend(h,game,16);click(h,game,'memory-16');click(h,game,'journey-next');assert.equal(game.getState().mode,'friends');
  click(h,game,'return');click(h,game,'home-continue');assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().undoCount,before.undoCount);assert(game.getState().hintUsed);
  game.destroy();
  const pending=saveForLevel(LEVELS[11],{placements:LEVELS[11].solution});pending.cleared[12]=true;pending.pendingResult={levelId:12,first:true,independent:true};
  const f=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(pending)]])});click(f.h,f.game,'menu');click(f.h,f.game,'modal-home');click(f.h,f.game,'home-album');click(f.h,f.game,'album-card-1');click(f.h,f.game,'scene-back');click(f.h,f.game,'album-return');click(f.h,f.game,'home-continue');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,13);f.game.destroy();
});

function resultFixture({id=2,reduced=false,...options}={}){
  const saved=saveForLevel(LEVELS[id-1],{placements:LEVELS[id-1].solution});
  for(let i=1;i<=id;i++)saved.cleared[i]=true;
  saved.pendingResult={levelId:id,first:true,independent:true};saved.reducedMotion=reduced;
  return createFixture({...options,seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
}

test('legacy completed results resume the next puzzle without replaying departure or adding a next button',()=>{
  const {h,game}=resultFixture();for(const image of h.images)image.onload();h.flushFrame();
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,3);
  assert(!game.getState().buttons.some(b=>b.id==='next'));assert.equal(game.getState().completionReward,null);assert.equal(h.frames.size,0);
  click(h,game,'menu');click(h,game,'modal-home');click(h,game,'home-continue');
  assert.equal(game.getState().mode,'play');assert.equal(h.frames.size,0);assert.equal(game.getState().level.id,3);game.destroy();
});

function launchFixture(reduced=false){
  const saved=saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}});saved.reducedMotion=reduced;
  const f=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  for(const image of f.h.images)image.onload();f.h.flushFrame();
  click(f.h,f.game,'home-continue');dragPiece(f.h,f.game,'B',LEVELS[0].solution.B);return f;
}

test('loaded cargo closes, ignites and leaves before the next ship enters automatically',()=>{
  const {h,game}=launchFixture();
  for(const at of [400,560,760,1400]){
    game.advanceTime(at-game.getState().launchTime);const s=game.getState();
    assert.equal(s.mode,'launch');assert(!s.buttons.some(b=>b.id==='next'));
    assert.deepEqual(s.progress.cleared,[1],'progress is committed before departure');
  }
  game.advanceTime(100);assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,2);
  assert(!game.getState().buttons.some(b=>b.id==='next'));assert.notEqual(game.getState().levelArrival,null);
  game.advanceTime(240);assert.equal(game.getState().levelArrival,null);assert.equal(h.frames.size,0);game.destroy();
});

test('departure can be skipped or paused; hidden and reduced motion do not replay it',()=>{
  for(const scenario of ['skip','menu','hidden','reduced']){
    const {h,game}=launchFixture(scenario==='reduced');game.advanceTime(200);
    if(scenario==='skip')click(h,game,'skip');
    if(scenario==='menu'){
      click(h,game,'menu');const at=game.getState().launchTime;
      game.advanceTime(4000);assert.equal(game.getState().mode,'launch');assert.equal(game.getState().launchTime,at);
      click(h,game,'modal-dismiss');game.advanceTime(2500);
    }
    if(scenario==='hidden'){h.trigger('Hide');h.trigger('Show');h.flushFrame();}
    assert.equal(game.getState().mode,'play',scenario);assert.equal(game.getState().level.id,2);game.advanceTime(320);assert.equal(h.frames.size,0,scenario);
    assert.deepEqual(game.getState().progress.cleared,[1]);game.destroy();
  }
});

test('completion routes to first postcard, next puzzle or route and retains actual save errors',()=>{
  for(const [id,target]of [[12,'postcard'],[16,'play'],[18,'play'],[24,'postcard'],[30,'postcard']]){
    const {h,game}=resultFixture({id});assert.equal(game.getState().mode,target);if(id===16)assert.equal(game.getState().level.id,17);game.destroy();
  }
  const {h,game}=resultFixture({storageWriteFails:true});
  click(h,game,'menu');click(h,game,'modal-sound');click(h,game,'modal-dismiss');
  assert(game.getState().saveWarning);assert(h.context.calls.some(c=>c[0]==='fillText'&&c[1]===game.getState().saveWarning));
  game.destroy();
});


test('new companions are announced during automatic continuation and stay in the roster',()=>{
  for(const id of [4,8,12,16,19,25]){
    const level=LEVELS[id-1],last=level.pieces.at(-1),placements=structuredClone(level.solution);delete placements[last.id];
    const saved=saveForLevel(level,{placements});saved.reducedMotion=false;saved.current.rotations[last.id]=0;
    const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});click(h,game,'home-continue');
    dragPiece(h,game,last.id,level.solution[last.id],{advanceMs:0});game.advanceTime(1740);
    assert.equal(game.getState().completionReward.friendLevel,id===12?null:id);assert.equal(game.getState().mode,id===12?'reward':'play');
    assert(!game.getState().buttons.some(b=>['next','result-friends'].includes(b.id)));
    assert(game.getState().journey.friends.some(f=>f.level===id));game.advanceTime(2500);assert.equal(game.getState().completionReward,null);assert.equal(h.frames.size,0);
    click(h,game,'menu');click(h,game,'modal-home');click(h,game,'home-friends');selectFriend(h,game,id);
    assert.equal(game.getState().journey.selectedFriendLevel,id);game.destroy();
  }
  const saved=saveForLevel(LEVELS[3],{placements:LEVELS[3].solution});saved.cleared[4]=true;saved.pendingResult={levelId:4,first:false,independent:true};
  const {game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().completionReward,null);game.destroy();
});
