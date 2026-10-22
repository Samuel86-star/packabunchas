import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createFixture,click,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(){const saved=saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}});const f=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});click(f.h,f.game,'home-continue');return f;}
function tap(h,game,p){touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchEnd',p);h.flushFrame();}

test('all four outside areas dismiss settings without changing the rescue',()=>{
  const {h,game}=fixture(),before=game.getState();
  for(const edge of ['top','bottom','left','right']){
    click(h,game,'menu');click(h,game,'modal-outside-'+edge);
    assert.equal(game.getState().modal,null);assert.equal(game.getState().mode,'play');
    assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().undoCount,before.undoCount);
  }
  const hint=game.getState().buttons.find(b=>b.id==='hint');click(h,game,'menu');
  tap(h,game,{x:hint.x+hint.w/2,y:hint.y+hint.h/2});
  assert.equal(game.getState().modal,null,'dismiss does not also open underlying hint');assert(!game.getState().hintUsed);game.destroy();
});

test('panel blank space and crossing/cancelled gestures do not dismiss or activate buttons',()=>{
  const {h,game}=fixture();click(h,game,'menu');
  const b=game.getState().buttons.find(b=>b.id==='modal-outside-left'),inside={x:b.x+b.w+8,y:b.y+65},outside={x:b.x+b.w/2,y:b.y+b.h/2};
  tap(h,game,inside);assert.equal(game.getState().modal,'menu');
  touchPoint(h,game,'TouchStart',outside);touchPoint(h,game,'TouchMove',inside);touchPoint(h,game,'TouchEnd',inside);h.flushFrame();assert.equal(game.getState().modal,'menu');
  touchPoint(h,game,'TouchStart',inside);touchPoint(h,game,'TouchEnd',outside);h.flushFrame();assert.equal(game.getState().modal,'menu');
  touchPoint(h,game,'TouchStart',outside);h.event('TouchCancel');touchPoint(h,game,'TouchEnd',outside);h.flushFrame();assert.equal(game.getState().modal,'menu');
  click(h,game,'modal-dismiss');assert.equal(game.getState().modal,null);game.destroy();
});

test('switch rows persist preferences without closing settings; restart outside cancels safely',()=>{
  const {h,game}=fixture();click(h,game,'menu');
  const read=()=>JSON.parse(h.storage.get(SAVE_KEY)),before=read();
  click(h,game,'modal-sound');assert.equal(read().sound,!before.sound);assert.equal(game.getState().modal,'menu');
  click(h,game,'modal-motion');assert.equal(read().reducedMotion,!before.reducedMotion);assert.equal(game.getState().modal,'menu');
  click(h,game,'modal-restart-confirm');assert.equal(game.getState().modal,'restart-confirm');click(h,game,'modal-outside-bottom');
  assert.equal(game.getState().modal,null);assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
  click(h,game,'menu');click(h,game,'modal-rules');click(h,game,'modal-outside-top');assert.equal(game.getState().modal,null);game.destroy();
});

test('home and pending result settings dismiss back to their own scene',()=>{
  for(const result of [false,true]){
    const saved=saveForLevel(LEVELS[3],{placements:result?LEVELS[3].solution:{}});
    if(result){saved.cleared[4]=true;saved.pendingResult={levelId:4,first:true,independent:true};}
    const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});const before=game.getState();
    click(h,game,'menu');
    assert.deepEqual(game.getState().buttons.filter(b=>['modal-close','modal-dismiss'].includes(b.id)).map(b=>b.id),['modal-dismiss']);
    click(h,game,'modal-outside-bottom');assert.equal(game.getState().mode,before.mode);assert.deepEqual(game.getState().progress,before.progress);game.destroy();
  }
});
