import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createFixture,click,selectFriend,touchPoint,saveForLevel,SAVE_KEY,PACKING_SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(id=18){
  const saved=saveForLevel(LEVELS[id-1],{placements:{A:LEVELS[id-1].solution.A},hintUsed:{[`${id}:1`]:true}});
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]);return {...createFixture({seed}),seed};
}

test('companion cards show identity and encounter information without changing progress',()=>{
  const {h,game,seed}=fixture(),before=seed.get(SAVE_KEY);
  click(h,game,'home-friends');
  assert.equal(game.getState().buttons.filter(b=>b.id.startsWith('friend-')).length,2);
  assert(h.context.calls.some(c=>c[0]==='fillText'&&c[1]==='相遇于 回声星 · 第 16 关'));
  assert(!game.getState().buttons.some(b=>b.id==='back'));
  selectFriend(h,game,8);assert.equal(game.getState().journey.selectedFriendLevel,8);
  selectFriend(h,game,12);assert.equal(game.getState().journey.selectedFriendLevel,12);
  click(h,game,'page-home');assert.equal(game.getState().mode,'home');assert.equal(seed.get(SAVE_KEY),before);
  game.destroy();
});

test('postcard browsing has one return action and cannot replace an unfinished rescue',()=>{
  const {h,game,seed}=fixture(),before=seed.get(SAVE_KEY);
  click(h,game,'home-album');
  const card=game.getState().buttons.find(b=>b.id==='album-card-1');assert(card.w*game.getViewport().scale>=120&&card.h*game.getViewport().scale>=44,'the mounted postcard and its caption share one wide touch target');
  click(h,game,'album-card-1');assert.equal(game.getState().mode,'postcard');
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['menu','page-home','scene-back']);
  assert.equal(game.getState().buttons.find(b=>b.id==='scene-back').label,'返回相册');
  click(h,game,'scene-back');click(h,game,'page-home');
  assert.equal(seed.get(SAVE_KEY),before);
  click(h,game,'home-continue');assert.equal(game.getState().level.id,18);
  assert.deepEqual(game.getState().pieces[0].placed,LEVELS[17].solution.A);assert(game.getState().hintUsed);
  game.destroy();
});

test('future companions are visible previews while rewards and reunion memories remain earned',()=>{
  const fresh=createFixture();click(fresh.h,fresh.game,'home-friends');selectFriend(fresh.h,fresh.game,16);
  assert.equal(fresh.game.getState().buttons.filter(b=>b.id.startsWith('friend-')).length,2);
  assert.deepEqual(fresh.game.getState().journey.friends,[]);
  assert(fresh.h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]).join('').includes('回声桥桥'));
  assert(!fresh.game.getState().buttons.some(b=>b.id==='memory-16'));
  assert(fresh.h.context.calls.some(c=>c[0]==='fillText'&&c[1]==='完成第 16 关后相遇'));
  click(fresh.h,fresh.game,'page-home');click(fresh.h,fresh.game,'home-album');click(fresh.h,fresh.game,'album-card-1');
  assert.equal(fresh.game.getState().mode,'postcard');assert.equal(fresh.game.getState().journey.chapters[0].fragments.count,0);assert.equal(fresh.game.getState().journey.chapters[0].complete,false);fresh.game.destroy();
  const {h,game,seed}=fixture(),before=seed.get(SAVE_KEY);click(h,game,'home-friends');click(h,game,'memory-16');
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['menu','journey-next']);
  click(h,game,'journey-next');assert.equal(game.getState().mode,'friends');assert.equal(seed.get(SAVE_KEY),before);game.destroy();
});

test('first postcard collection returns through the route and later album browsing does not replay it',()=>{
  const saved=saveForLevel(LEVELS[11],{placements:LEVELS[11].solution});
  saved.cleared[12]=true;saved.pendingResult={levelId:12,first:true,independent:true};
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),{h,game}=createFixture({seed});
  click(h,game,'menu');returnHome(h,game);click(h,game,'home-album');click(h,game,'album-card-1');click(h,game,'scene-back');
  assert.deepEqual(JSON.parse(seed.get(PACKING_SAVE_KEY)).pendingResult,{...saved.pendingResult,stage:'route'});game.destroy();
  const f=createFixture({seed});assert.equal(f.game.getState().mode,'chapter');
  assert(!f.game.getState().buttons.some(b=>b.id==='journey-next'));click(f.h,f.game,'level-13');assert.equal(f.game.getState().mode,'play');assert.equal(f.game.getState().level.id,13);f.game.destroy();
});

test('card arrows stop at both ends and browsing across stars returns to the source route',()=>{
  const {h,game,seed}=fixture(),before=seed.get(SAVE_KEY);
  click(h,game,'home-route');click(h,game,'chapter-1');click(h,game,'friends');
  assert(game.getState().buttons.find(b=>b.id==='friend-prev').disabled);
  click(h,game,'friend-prev');assert.equal(game.getState().journey.selectedFriendLevel,4);
  selectFriend(h,game,25);assert.equal(game.getState().journey.chapterId,3);
  assert(game.getState().buttons.find(b=>b.id==='friend-next').disabled);
  click(h,game,'friend-next');assert.equal(game.getState().journey.selectedFriendLevel,25);
  click(h,game,'return');assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,1);
  assert.equal(seed.get(SAVE_KEY),before);game.destroy();
});

test('horizontal card swipes navigate once; taps, vertical motion, cancel and multitouch never navigate',()=>{
  const saved=saveForLevel(LEVELS[0]);saved.reducedMotion=false;
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),{h,game}=createFixture({seed});
  click(h,game,'home-friends');const before=seed.get(SAVE_KEY),sy=game.getViewport().logicalHeight/844;
  const start={x:260,y:330*sy},left={x:105,y:338*sy},vertical={x:255,y:470*sy};
  const down=()=>touchPoint(h,game,'TouchStart',start),move=p=>touchPoint(h,game,'TouchMove',p),up=p=>touchPoint(h,game,'TouchEnd',p);
  down();up(start);assert.equal(game.getState().journey.selectedFriendLevel,4);
  down();move(vertical);up(vertical);assert.equal(game.getState().journey.selectedFriendLevel,4);
  down();move({x:235,y:start.y});up({x:235,y:start.y});assert.equal(game.getState().journey.selectedFriendLevel,4);game.advanceTime(200);
  down();move(left);h.trigger('TouchCancel');up(left);assert.equal(game.getState().journey.selectedFriendLevel,4);
  down();touchPoint(h,game,'TouchMove',left,1,{touches:[{id:1,...left},{id:2,x:230,y:start.y}]});up(left);assert.equal(game.getState().journey.selectedFriendLevel,4);
  down();move(left);up(left);assert.equal(game.getState().journey.selectedFriendLevel,8);assert(game.getState().friendTransition);
  assert(h.frames.size<=1);game.advanceTime(game.getState().friendTransition?.duration??0);assert.equal(game.getState().friendTransition,null);assert.equal(h.frames.size,game.getState().ambient.active?1:0);
  click(h,game,'menu');down();move(left);up(left);assert.equal(game.getState().journey.selectedFriendLevel,8);click(h,game,'modal-dismiss');
  down();move(left);h.trigger('Hide');h.trigger('Show');up(left);assert.equal(game.getState().journey.selectedFriendLevel,8);
  assert.deepEqual(game.getState().progress.cleared,[]);assert.deepEqual(game.getState().journey.friends,[]);
  assert.equal(seed.get(SAVE_KEY),before,'migration never writes the original namespace');const current=JSON.parse(seed.get(PACKING_SAVE_KEY));assert.equal(current.music,false);assert.deepEqual(current.unreadFriends,{});assert.deepEqual(current.learned,{});game.destroy();
});

test('entering the journal from later stars selects a real first page and the first swipe advances it',()=>{
  for(const chapter of [4,5,6]){
    const {h,game}=createFixture();click(h,game,'home-route');for(let id=2;id<=chapter;id++)click(h,game,'chapter-'+id);click(h,game,'friends');
    assert.equal(game.getState().journey.selectedFriendLevel,4,'visible page and swipe cursor must agree');
    const sy=game.getViewport().logicalHeight/844;
    touchPoint(h,game,'TouchStart',{x:260,y:330*sy});
    touchPoint(h,game,'TouchMove',{x:105,y:338*sy});
    touchPoint(h,game,'TouchEnd',{x:105,y:338*sy});game.advanceTime(game.getState().friendTransition?.duration??0);
    assert.equal(game.getState().journey.selectedFriendLevel,8);
    click(h,game,'return');assert.equal(game.getState().journey.chapterId,chapter);
    assert.deepEqual(game.getState().progress.cleared,[]);game.destroy();
  }
});

test('buddy navigation uses the original short slide and responds to another tap without queuing',()=>{
 const saved=saveForLevel(LEVELS[0]);saved.reducedMotion=false;
 const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
 try{
  click(h,game,'home-friends');click(h,game,'friend-next');
  assert.equal(game.getState().friendTransition.duration,220);
  game.advanceTime(100);click(h,game,'friend-next');
  assert.equal(game.getState().journey.selectedFriendLevel,12);
  assert.equal(game.getState().friendTransition.fromLevel,8);
  game.advanceTime(220);assert.equal(game.getState().friendTransition,null);
  const sy=game.getViewport().logicalHeight/844;
  touchPoint(h,game,'TouchStart',{x:260,y:330*sy});
  touchPoint(h,game,'TouchMove',{x:230,y:330*sy});
  touchPoint(h,game,'TouchEnd',{x:230,y:330*sy});
  assert.equal(game.getState().journey.selectedFriendLevel,12);
  assert.equal(game.getState().friendTransition,null);
 }finally{game.destroy();}
});
