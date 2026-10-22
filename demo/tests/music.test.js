import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusic} from '../music.js';
function fixture(play){
  const p={plays:0,pauses:0,destroyed:false,events:{},play(){this.plays++;return play?.();},pause(){this.pauses++;},destroy(){this.destroyed=true;},addEventListener(k,fn){this.events[k]=fn;},removeEventListener(k){delete this.events[k];}};
  let creates=0,errors=0;
  const music=createMusic({src:'loop.mp3',createAudio:()=>{creates++;return p;},onError:()=>errors++});
  return {p,music,get creates(){return creates;},get errors(){return errors;}};
}
test('starts only after enabled + gesture; repeated actions do not restart the loop',()=>{
  const f=fixture();f.music.setEnabled(true);assert.equal(f.creates,0);f.music.activate();
  assert.equal(f.creates,1);assert.equal(f.p.loop,true);assert.equal(f.p.autoplay,false);assert.equal(f.p.src,'loop.mp3');
  for(let i=0;i<30;i++)f.music.activate();assert.equal(f.p.plays,1);
  f.music.setEnabled(false);const n=f.p.plays;f.music.activate();assert.equal(f.p.plays,n);
  f.music.setEnabled(true);assert.equal(f.creates,1);assert.equal(f.p.plays,2);
});
test('hidden and interrupted are independent gates; destroy cannot be revived',()=>{
  const f=fixture();f.music.setEnabled(true);f.music.activate();f.music.setHidden(true);f.music.setInterrupted(true);
  f.music.setHidden(false);assert.equal(f.p.plays,1);f.music.setInterrupted(false);assert.equal(f.p.plays,2);
  f.music.setEnabled(false);f.music.setHidden(true);f.music.setHidden(false);assert.equal(f.p.plays,2);
  f.music.destroy();f.music.setEnabled(true);f.music.activate();assert.equal(f.p.plays,2);assert.equal(f.p.destroyed,true);assert.deepEqual(f.p.events,{});
});
test('late play resolution after mute stays paused; rejection permits gesture retry without unhandled rejection',async()=>{
  let resolve;const f=fixture(()=>new Promise(r=>resolve=r));f.music.setEnabled(true);f.music.activate();f.music.setEnabled(false);
  const pauses=f.p.pauses;resolve();await Promise.resolve();assert(f.p.pauses>pauses);
  const failed=fixture(()=>Promise.reject(Error('autoplay blocked')));failed.music.setEnabled(true);failed.music.activate();await Promise.resolve();
  assert.equal(failed.errors,1);failed.music.activate();await Promise.resolve();assert.equal(failed.p.plays,2);assert.equal(failed.errors,1);
});
test('unavailable audio never prevents game execution; async error retries only at next interaction',()=>{
  const music=createMusic({createAudio:()=>{throw Error('missing');},src:'loop.mp3'});
  assert.doesNotThrow(()=>{music.setEnabled(true);music.activate();music.destroy();});
  const f=fixture();f.music.setEnabled(true);f.music.activate();f.p.events.error();assert.equal(f.p.plays,1);
  f.music.activate();assert.equal(f.p.plays,2);
});
