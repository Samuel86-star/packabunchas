import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixture,click,SAVE_KEY} from './runtime-harness.mjs';

test('native loop shares persisted sound switch, survives navigation, pauses for lifecycle, cleans up',()=>{
  const {h,game}=createFixture();assert.equal(h.musicPlayers.length,0);
  click(h,game,'menu');assert.equal(h.musicPlayers.length,1);const p=h.musicPlayers[0];assert.equal(p.plays,1);assert.equal(p.src,'assets/audio/star-voyage.mp3');
  click(h,game,'modal-sound');assert.equal(JSON.parse(h.storage.get(SAVE_KEY)).sound,false);
  h.trigger('Hide');h.trigger('Show');assert.equal(p.plays,1);
  click(h,game,'modal-sound');assert.equal(p.plays,2);
  click(h,game,'modal-dismiss');click(h,game,'home-continue');assert.equal(p.plays,2);
  h.trigger('AudioInterruptionBegin');h.trigger('Hide');h.trigger('AudioInterruptionEnd');assert.equal(p.plays,2);
  h.trigger('Show');assert.equal(p.plays,3);game.destroy();assert(p.destroyed);assert.deepEqual(p.events,{});
  h.trigger('Show');assert.equal(p.plays,3);
});
test('returning muted player never creates music until explicitly enabling sound',()=>{
  const seed=new Map([[SAVE_KEY,JSON.stringify({schema:1,sound:false})]]),{h,game}=createFixture({seed});
  click(h,game,'menu');assert.equal(h.musicPlayers.length,0);
  click(h,game,'modal-sound');assert.equal(h.musicPlayers.length,1);assert.equal(h.musicPlayers[0].plays,1);game.destroy();
});
