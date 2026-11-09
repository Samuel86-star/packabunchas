import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixture,click,touchPoint,SAVE_KEY} from './runtime-harness.mjs';
import {PRODUCTION_CAMPAIGN} from '../../../demo/production-campaign.js';
import {freshSave} from '../../../demo/storage.js';
import {newAttempt} from '../../../demo/core.js';
function fixture(id){
 const save=freshSave(PRODUCTION_CAMPAIGN);save.reducedMotion=true;save.sound=false;
 for(let n=1;n<id;n++)save.cleared[n]=true;
 save.current=newAttempt(PRODUCTION_CAMPAIGN.levels[id-1]);
 const f=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])});
 click(f.h,f.game,'home-continue');f.game.advanceTime(300);
 assert.equal(f.game.getState().level.id,id);return f;
}
function center(game,id='turn-0'){const b=game.getState().buttons.find(b=>b.id===id);assert(b,id);return{x:b.x+b.w/2,y:b.y+b.h/2};}

test('native cabin press previews, matching release commits exactly once, foreign release is ignored',()=>{
 const {h,game}=fixture(35);try{
  const before=game.getState(),p=center(game);
  touchPoint(h,game,'TouchStart',p,11);h.flushFrame();
  assert.equal(game.getState().packing.cabinPreview.allowed,true);assert.equal(game.getState().undoCount,before.undoCount);
  touchPoint(h,game,'TouchEnd',p,99,{touches:[{id:11,...p}]});h.flushFrame();assert(game.getState().packing.cabinPreview);
  touchPoint(h,game,'TouchEnd',p,11);game.advanceTime(600);
  assert.equal(game.getState().packing.cabinPreview,null);assert.equal(game.getState().undoCount,before.undoCount+1);
  touchPoint(h,game,'TouchEnd',p,11);game.advanceTime(600);assert.equal(game.getState().undoCount,before.undoCount+1);
 }finally{game.destroy();}
});

test('native move-out, touch cancel, background and resize discard uncommitted cabin preview',()=>{
 for(const interrupt of ['out','cancel','hide','resize']){
  const {h,game}=fixture(35);try{
   const p=center(game),before=game.getState().undoCount;
   touchPoint(h,game,'TouchStart',p,7);h.flushFrame();assert(game.getState().packing.cabinPreview);
   if(interrupt==='out'){touchPoint(h,game,'TouchMove',{x:p.x+100,y:p.y+100},7);touchPoint(h,game,'TouchMove',p,7);}
   if(interrupt==='cancel')touchPoint(h,game,'TouchCancel',p,7);
   if(interrupt==='hide'){h.trigger('Hide');h.trigger('Show');}
   if(interrupt==='resize')h.trigger('WindowResize');
   touchPoint(h,game,'TouchEnd',p,7);game.advanceTime(600);
   assert.equal(game.getState().packing.cabinPreview,null,interrupt);assert.equal(game.getState().undoCount,before,interrupt);
  }finally{game.destroy();}
 }
});

test('native disabled locked-side control still shows truthful preview and never commits',()=>{
 const {h,game}=fixture(51);try{
  const held=game.getState().heldCabin;assert.equal(held,0);const id='turn-'+held;
  assert(game.getState().buttons.find(b=>b.id===id).disabled);
  const p=center(game,id),before=game.getState().undoCount;
  touchPoint(h,game,'TouchStart',p,4);h.flushFrame();assert.equal(game.getState().packing.cabinPreview.allowed,false);
  touchPoint(h,game,'TouchEnd',p,4);game.advanceTime(600);assert.equal(game.getState().undoCount,before);assert.equal(game.getState().packing.cabinPreview,null);
 }finally{game.destroy();}
});
