import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createFixture,click,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(id=1,options={}){
  const saved=saveForLevel(LEVELS[id-1],options),seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]);
  const f=createFixture({seed});click(f.h,f.game,'home-route');return {...f,seed};
}

test('route makes its current waypoint the continuation; locked nodes cannot start',()=>{
  const {h,game}=fixture(8);
  const buttons=game.getState().buttons;
  assert(buttons.filter(b=>b.id.startsWith('level-')).length>0&&buttons.filter(b=>b.id.startsWith('level-')).length<12,'only visible nodes are interactive');
  assert(!buttons.some(b=>['back','continue'].includes(b.id)));
  assert.equal(buttons.find(b=>b.id==='level-8').label,'第 08 关 · 出发');
  assert(game.getState().progress.cleared.includes(7),'completed earlier stops remain in the scrolled route');
  assert(!buttons.find(b=>b.id==='chapter-2').disabled);
  click(h,game,'level-9');assert.equal(game.getState().mode,'chapter');click(h,game,'chapter-2');assert.equal(game.getState().journey.chapterId,2);assert(game.getState().buttons.find(b=>b.id==='level-13').disabled);click(h,game,'chapter-1');
  click(h,game,'level-8');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,8);
  game.destroy();
});

test('chapter browsing and returning through settings preserve the unfinished puzzle',()=>{
  const {h,game,seed}=fixture(18,{placements:{A:LEVELS[17].solution.A},hintUsed:{'18:1':true}});
  const before=JSON.parse(seed.get(SAVE_KEY));
  click(h,game,'chapter-1');assert.equal(game.getState().journey.chapterId,1);
  click(h,game,'chapter-2');assert.equal(game.getState().journey.chapterId,2);
  assert(game.getState().buttons.filter(b=>b.id.startsWith('level-')).length>0);
  assert(game.getState().buttons.find(b=>b.id==='level-19').disabled);assert(!game.getState().buttons.find(b=>b.id==='chapter-3').disabled);
  click(h,game,'menu');returnHome(h,game);click(h,game,'home-route');click(h,game,'level-18');
  assert.deepEqual(game.getState().pieces[0].placed,LEVELS[17].solution.A);assert(game.getState().hintUsed);
  assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).current,before.current);
  game.destroy();
});

test('completed waypoint replays directly and chapter collection entries retain context',()=>{
  const {h,game}=fixture(13);click(h,game,'chapter-1');
  click(h,game,'postcard');assert.equal(game.getState().mode,'postcard');click(h,game,'scene-back');
  click(h,game,'friends');assert.equal(game.getState().journey.chapterId,1);click(h,game,'return');
  for(let n=0;n<12&&!game.getState().buttons.some(b=>b.id==='level-4');n++)click(h,game,'route-down');
  click(h,game,'level-4');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,4);
  assert.deepEqual(game.getState().progress.cleared,Array.from({length:12},(_,i)=>i+1));game.destroy();
});
