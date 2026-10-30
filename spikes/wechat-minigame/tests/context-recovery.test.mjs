import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixture,harness,click,touchPoint} from './runtime-harness.mjs';

// Model a host replacing the surface while hidden. This is not a device test.
test('show rebinds a replaced context, rebuilds lamp gradients and preserves input/state',()=>{
 const {h,game}=createFixture();
 try{
  click(h,game,'home-continue');
  for(let i=0;i<100;i++)h.flushFrame();
  assert.equal(game.getState().mode,'play');
  const unitLamps=c=>c.calls.filter(call=>call[0]==='createLinearGradient'&&call.slice(1).join(',')==='0,0,0,0,0,1').length;
  assert.equal(unitLamps(h.context),2,'lamp gradients warmed on original context');
  for(let cycle=0;cycle<3;cycle++){
   const before=game.getState(),old=h.canvas.getContext('2d');
   h.trigger('Hide');
   const stored=[...h.storage],oldCalls=old.calls.length;
   const replacement=harness().context;
   h.canvas.getContext=()=>replacement;
   h.flushFrame(30000);assert.equal(old.calls.length,oldCalls,'no hidden painting');
   h.trigger('Show');h.flushFrame();
   assert.equal(old.calls.length,oldCalls,'dead context is never painted again');
   assert(replacement.calls.some(call=>call[0]==='drawImage'),'new context paints art');
   assert.equal(unitLamps(replacement),2,'context-owned lamp gradients rebuilt');
   assert.deepEqual(game.getState().pieces,before.pieces);
   assert.deepEqual([...h.storage],stored,'restore does not change save');
   const piece=game.getState().pieces.find(p=>!p.locked&&!p.placed),[x,y]=piece.cells[0];
   const point={x:piece.view.x+(x+.5)*piece.view.u,y:piece.view.y+(y+.5)*piece.view.u};
   touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchMove',{x:point.x+12,y:point.y-12});
   assert.equal(game.getState().drag?.id,piece.id,'input still maps to the restored surface');
   h.trigger('TouchCancel');h.flushFrame();
  }
 }finally{game.destroy();}
});
