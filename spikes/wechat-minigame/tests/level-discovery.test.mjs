import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFixture,click,touchPoint,dragPiece,saveForLevel,requireFromTest,root,SAVE_KEY,PACKING_SAVE_KEY} from './runtime-harness.mjs';
import path from 'node:path';
const oldSaves=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-v1-saves.json',import.meta.url),'utf8'));
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));

test('fixed cargo in hull gaps cannot be selected or filled and does not create an idle animation',()=>{
  const level=LEVELS[8],seed=new Map([[SAVE_KEY,JSON.stringify(saveForLevel(level))]]),{h,game}=createFixture({seed});
  click(h,game,'home-continue');const before=game.getState(),b=before.level.geometry;
  const box={x:b.x+4.5*b.u,y:b.y+.5*b.u};
  touchPoint(h,game,'TouchStart',box);touchPoint(h,game,'TouchEnd',box);h.flushFrame();
  assert.equal(game.getState().selected,null);assert.equal(game.getState().drag,null);
  const p=game.getState().pieces.find(p=>p.id==='A'),[cx,cy]=p.cells[0],point={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
  touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);h.flushFrame();
  while(game.getState().pieces.find(p=>p.id==='A').rotation!==0)click(h,game,'rotate');
  const undoCount=game.getState().undoCount,buttons=game.getState().buttons.map(b=>b.id);
  const preview=dragPiece(h,game,'A',{x:3,y:0,r:0});assert.equal(preview.valid,false);
  assert(game.getState().pieces.every(p=>p.placed===null));assert.equal(game.getState().undoCount,undoCount);
  assert.deepEqual(game.getState().progress,before.progress);assert.deepEqual(game.getState().buttons.map(b=>b.id),buttons);
  game.advanceTime(1200);assert.equal(h.frames.size,game.getState().ambient.active?1:0);game.destroy();
});

test('known v1 level 9 resumes the new puzzle with retained progress and fresh hint',()=>{
  const old=oldSaves[0],seed=new Map([[SAVE_KEY,JSON.stringify(old)]]),{h,game}=createFixture({seed});
  assert(game.getState().saveWarning);click(h,game,'home-continue');
  const s=game.getState();assert.equal(s.mode,'play');assert.equal(s.level.id,9);
  assert(s.pieces.every(p=>p.placed===null));assert.equal(s.undoCount,0);assert.equal(s.hintUsed,false);
  assert.deepEqual(s.progress.cleared,[1,2,3,4,5,6,7,8]);
  assert.equal(seed.get(SAVE_KEY),JSON.stringify(old),'original bytes survive migration');const saved=JSON.parse(seed.get(PACKING_SAVE_KEY));assert.equal(saved.current.version,2);assert.equal(saved.packing.legacy.raw,JSON.stringify(old));assert.equal(saved.hintUsed['1:1'],true);assert.equal(saved.hintUsed['9:1'],undefined);
  click(h,game,'hint');assert.equal(game.getState().packing.guidance.layer,'observe');assert.equal(game.getState().hintUsed,false,'observation does not consume a revealed action');
  game.destroy();
});

test('known v1 chapter postcard remains collected and continues to level 13',()=>{
  const old=oldSaves[1],seed=new Map([[SAVE_KEY,JSON.stringify(old)]]),{h,game}=createFixture({seed});
  assert.equal(game.getState().mode,'postcard');assert(game.getState().journey.chapters[0].complete);
  assert(game.getState().journey.friends.some(f=>f.level===12));
  click(h,game,'journey-next');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,13);
  assert.equal(game.getState().progress.cleared.length,12);assert.equal(seed.get(SAVE_KEY),JSON.stringify(old));assert.equal(JSON.parse(seed.get(PACKING_SAVE_KEY)).packing.legacy.raw,JSON.stringify(old));game.destroy();
});
