import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createFixture,click,touchPoint,saveForLevel,SAVE_KEY,PACKING_SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(){const saved=saveForLevel(LEVELS[0],{placements:{A:LEVELS[0].solution.A}});const f=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});click(f.h,f.game,'home-continue');return f;}
function tap(h,game,p){touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchEnd',p);h.flushFrame();}

test('packing menu shields the rescue at all four outside edges and closes explicitly',()=>{
 const {h,game}=fixture(),before=game.getState();click(h,game,'menu');
 for(const p of [{x:3,y:3},{x:387,y:3},{x:3,y:game.getViewport().logicalHeight-3},{x:387,y:game.getViewport().logicalHeight-3}]){tap(h,game,p);assert.equal(game.getState().modal,'menu');assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().undoCount,before.undoCount);}
 const hint=before.buttons.find(b=>b.id==='hint');tap(h,game,{x:hint.x+hint.w/2,y:hint.y+hint.h/2});assert.equal(game.getState().modal,'menu');assert(!game.getState().hintUsed);
 click(h,game,'modal-resume');assert.equal(game.getState().modal,null);game.destroy();
});

test('packing panel blank space and crossing or cancelled gestures never activate a menu button',()=>{
 const {h,game}=fixture();click(h,game,'menu');const button=game.getState().buttons.find(b=>b.id==='modal-rules'),inside={x:button.x+button.w/2,y:button.y+button.h/2},outside={x:2,y:2};
 tap(h,game,outside);assert.equal(game.getState().modal,'menu');
 touchPoint(h,game,'TouchStart',outside);touchPoint(h,game,'TouchEnd',inside);assert.equal(game.getState().modal,'menu');
 touchPoint(h,game,'TouchStart',inside);touchPoint(h,game,'TouchMove',outside);touchPoint(h,game,'TouchEnd',outside);assert.equal(game.getState().modal,'menu');
 touchPoint(h,game,'TouchStart',inside);h.event('TouchCancel');touchPoint(h,game,'TouchEnd',inside);assert.equal(game.getState().modal,'menu');
 click(h,game,'modal-resume');assert.equal(game.getState().modal,null);game.destroy();
});

test('packing menu switches persist preferences; cancelled restart returns to the same menu',()=>{
 const {h,game}=fixture(),before=game.getState();click(h,game,'menu');
 const read=()=>JSON.parse(h.storage.get(PACKING_SAVE_KEY)),saved=read();
 click(h,game,'modal-music');assert.equal(read().music,!saved.music);assert.equal(game.getState().modal,'menu');
 click(h,game,'modal-sound');assert.equal(read().sound,!saved.sound);assert.equal(game.getState().modal,'menu');
 click(h,game,'modal-motion');assert.equal(read().reducedMotion,!saved.reducedMotion);assert.equal(game.getState().modal,'menu');
 click(h,game,'modal-restart-confirm');assert.equal(game.getState().modal,'restart-confirm');
 tap(h,game,{x:2,y:2});assert.equal(game.getState().modal,'restart-confirm');click(h,game,'modal-0');assert.equal(game.getState().modal,'menu');assert.deepEqual(game.getState().pieces,before.pieces);assert.equal(game.getState().undoCount,before.undoCount);game.destroy();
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
