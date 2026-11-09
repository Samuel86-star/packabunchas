import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createFixture,click,requireFromTest,root,SAVE_KEY,saveForLevel} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));

test('retired experiments cannot override campaign continuation or rewrite their old saves',()=>{
  const saved=saveForLevel(LEVELS[18]);
  saved.current.placements.A={...LEVELS[18].solution.A};
  saved.current.rotations.A=LEVELS[18].solution.A.r;
  const retired=new Map([
    ['packabunchas.trial.tiaotiao.v1','retired experimental save'],
    ['packabunchas.trial.last-passenger.v1','another retired save'],
  ]);
  const seed=new Map([...retired,[SAVE_KEY,JSON.stringify(saved)]]),{h,game}=createFixture({seed});
  assert.equal(LEVELS.length,30);
  assert.deepEqual(game.getState().buttons.filter(b=>b.id.startsWith('home-')).map(b=>b.id),['home-continue','home-route','home-friends','home-album']);
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label.split(' · ')[0],'继续第 19 关');
  click(h,game,'home-continue');
  assert.equal(game.getState().level.id,19);
  assert.deepEqual(game.getState().pieces.find(p=>p.id==='A').placed,saved.current.placements.A);
  click(h,game,'menu');returnHome(h,game);
  h.trigger('Hide');
  for(const [key,value] of retired)assert.equal(seed.get(key),value);
  const restored=JSON.parse(seed.get(SAVE_KEY));
  assert.deepEqual(restored.current,saved.current);
  assert.deepEqual(restored.cleared,saved.cleared);
  assert.deepEqual(restored.hintUsed,saved.hintUsed);
  game.destroy();
});
