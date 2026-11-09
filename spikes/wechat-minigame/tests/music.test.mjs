import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixture,click,SAVE_KEY,PACKING_SAVE_KEY} from './runtime-harness.mjs';

test('native music and effects switches are independent, crossfade on play and respect lifecycle',()=>{
 const {h,game}=createFixture();assert.equal(h.musicPlayers.length,0);
 click(h,game,'menu');const home=h.musicPlayers[0];h.advanceTimers(1400);assert.equal(home.volume,.28);
 click(h,game,'modal-sound');assert.equal(JSON.parse(h.storage.get(PACKING_SAVE_KEY)).sound,false);assert.equal(home.plays,1);
 click(h,game,'modal-music');assert.equal(home.volume,0);assert.equal(JSON.parse(h.storage.get(PACKING_SAVE_KEY)).music,false);
 h.trigger('Hide');h.trigger('Show');h.flushFrame(0);assert.equal(home.plays,1);
 click(h,game,'modal-music');assert.equal(home.plays,2);
 click(h,game,'modal-dismiss');click(h,game,'home-continue');assert.equal(h.musicPlayers.length,2);
 const play=h.musicPlayers[1];assert.equal(play.src,'assets/audio/quiet-orbit.mp3');h.advanceTimers(700);assert(play.volume>0);h.advanceTimers(700);assert.equal(home.volume,0);
 h.trigger('AudioInterruptionBegin');h.trigger('Hide');h.trigger('AudioInterruptionEnd');const count=play.plays;
 h.trigger('Show');assert.equal(play.plays,count+1);game.destroy();assert(h.musicPlayers.every(p=>p.destroyed));assert.equal(h.timers.size,0);
});
test('returning muted player stays silent; effects alone do not enable music and preferences reload',()=>{
 const seed=new Map([[SAVE_KEY,JSON.stringify({schema:1,sound:false})]]),{h,game}=createFixture({seed});
 click(h,game,'menu');assert.equal(h.musicPlayers.length,0);
 click(h,game,'modal-sound');assert.equal(h.musicPlayers.length,0);assert.equal(JSON.parse(seed.get(PACKING_SAVE_KEY)).music,false);
 click(h,game,'modal-music');assert.equal(h.musicPlayers.length,1);game.destroy();
 const f=createFixture({seed});click(f.h,f.game,'menu');assert.equal(f.h.musicPlayers.length,1);f.game.destroy();
});

test('native paused/stopped/ended callbacks restore the current voice, never outgoing or hidden playback',()=>{
 for(const event of ['pause','stop','ended']){
  const {h,game}=createFixture();click(h,game,'home-continue');h.advanceTimers(1400);
  const p=h.musicPlayers.find(p=>p.src.endsWith('quiet-orbit.mp3')),before=p.plays;
  p.paused=true;p.events[event]();h.advanceTimers(120);assert.equal(p.plays,before+1,event);assert(!p.paused);
  p.events[event]();h.advanceTimers(120);assert.equal(p.plays,before+1,'late event while playing is ignored');
  click(h,game,'menu');p.paused=true;p.events[event]();h.trigger('Hide');h.advanceTimers(500);
  const paused=p.plays;assert(p.paused);h.trigger('AudioInterruptionBegin');h.trigger('Show');assert.equal(p.plays,paused);
  h.trigger('AudioInterruptionEnd');assert.equal(p.plays,paused+1);game.destroy();assert.equal(h.timers.size,0);
 }
});

test('native runtime accepts repeated host loop restarts without cutting music or scheduling extra play calls',()=>{
 const {h,game}=createFixture();click(h,game,'home-continue');h.advanceTimers(1400);
 const p=h.musicPlayers.find(p=>p.src.endsWith('quiet-orbit.mp3')),plays=p.plays,pauses=p.pauses;
 for(let cycle=0;cycle<3;cycle++){
  p.paused=true;p.events.pause();h.advanceTimers(2);
  p.paused=false;p.events.play();h.advanceTimers(200);
  assert.equal(p.pauses,pauses,'host restart stays audible');assert.equal(p.plays,plays,'no duplicate recovery');
  assert(!p.paused);assert.equal(p.volume,.28*.78);
 }
 game.destroy();assert.equal(h.timers.size,0);
});

test('native handoff detects a silent frozen playhead without touching saved music preferences',()=>{
 const {h,game}=createFixture(),createAudio=h.wx.createInnerAudioContext;
 h.wx.createInnerAudioContext=()=>{
  const p=createAudio();p.currentTime=0;
  p.onTimeUpdate=f=>{p.events.timeupdate=f;};p.offTimeUpdate=()=>{delete p.events.timeupdate;};return p;
 };
 click(h,game,'home-continue');
 const p=h.musicPlayers.find(p=>p.src.endsWith('quiet-orbit.mp3'));p.currentTime=1.4111;
 h.advanceTimers(1400);const plays=p.plays,save=h.storage.get(PACKING_SAVE_KEY);
 assert(!p.paused);assert.equal(p.volume,.28*.78);
 h.advanceTimers(2000);assert.equal(p.plays,plays+1);assert(!p.paused);
 assert.equal(h.storage.get(PACKING_SAVE_KEY),save,'automatic recovery must not toggle saved preferences');
 h.advanceTimers(10000);assert.equal(p.plays,plays+1,'only one handoff check');
 game.destroy();assert.equal(h.timers.size,0);assert.equal(p.events.timeupdate,undefined);
});


test('only iOS retains silent outgoing BGM; other and unknown devices keep normal pause behavior',()=>{
 for(const platform of ['ios','android','devtools',undefined]){
  const {h,game}=createFixture({deviceInfo:{platform}});click(h,game,'home-continue');h.advanceTimers(1400);
  const home=h.musicPlayers.find(p=>p.src.endsWith('star-voyage.mp3'));
  assert.equal(home.volume,0);assert.equal(home.paused,platform!=='ios',String(platform));
  game.destroy();assert(h.musicPlayers.every(p=>p.paused&&p.destroyed));assert.equal(h.timers.size,0);
 }
});

function finishHome(h,game){
 for(let i=0;i<70;i++)h.flushFrame(16);
 assert.equal(game.getState().homeArrival,null);assert.equal(game.getState().resources.phase,'ready');
}

test('native BGM starts after the complete home frame without a touch, once and outside rendering',()=>{
 const {h,game}=createFixture();assert.equal(h.musicPlayers.length,0,'entry animation remains silent');
 finishHome(h,game);assert.equal(h.musicPlayers.length,0,'start is deferred out of the painted frame');
 h.advanceTimers(0);assert.equal(h.musicPlayers.length,1);assert(!h.musicPlayers[0].paused);
 h.advanceTimers(1400);assert.equal(h.musicPlayers[0].volume,.28);
 finishHome(h,game);h.advanceTimers(0);assert.equal(h.musicPlayers[0].plays,1,'redraw cannot restart music');
 assert.equal(h.audioStarts,0,'autostart must not play effects');game.destroy();assert.equal(h.timers.size,0);
});

test('native home autostart waits for resources and respects saved music mute',()=>{
 const loading=createFixture({loadArt:false});
 for(let i=0;i<100;i++){loading.h.flushFrame(16);loading.h.advanceTimers(16);}
 assert.equal(loading.h.musicPlayers.length,0);loading.game.destroy();
 const seed=new Map([[SAVE_KEY,JSON.stringify({schema:1,music:false,sound:true,reducedMotion:true})]]),{h,game}=createFixture({seed});
 h.advanceTimers(0);finishHome(h,game);h.advanceTimers(2000);assert.equal(h.musicPlayers.length,0);
 assert.equal(game.getState().audio.music,false);game.destroy();assert.equal(h.timers.size,0);
});

test('reduced-motion home starts music after its first complete frame and still honors audio interruption',()=>{
 const seed=new Map([[SAVE_KEY,JSON.stringify({schema:1,music:true,sound:false,reducedMotion:true})]]),{h,game}=createFixture({seed});
 assert.equal(game.getState().homeArrival,null);assert.equal(h.musicPlayers.length,0);
 h.trigger('AudioInterruptionBegin');h.advanceTimers(0);assert.equal(h.musicPlayers.length,0);
 h.trigger('AudioInterruptionEnd');assert.equal(h.musicPlayers.length,1);assert(!h.musicPlayers[0].paused);
 assert.equal(h.audioStarts,0);game.destroy();assert.equal(h.timers.size,0);
});

test('hiding or destroying before deferred home autostart prevents background audio',()=>{
 for(const destroy of [false,true]){
  const {h,game}=createFixture();finishHome(h,game);
  if(destroy)game.destroy();else h.trigger('Hide');
  h.advanceTimers(2000);assert.equal(h.musicPlayers.length,0);
  if(!destroy){h.trigger('Show');h.flushFrame();h.advanceTimers(0);assert.equal(h.musicPlayers.length,1);game.destroy();}
  assert.equal(h.timers.size,0);
 }
});

test('a native autoplay rejection is retried by the first ordinary touch, without requiring settings',()=>{
 const {h,game}=createFixture(),createAudio=h.wx.createInnerAudioContext;
 h.wx.createInnerAudioContext=()=>{
  const p=createAudio(),play=p.play;
  p.play=function(){if(!this.rejected){this.rejected=true;this.events.error?.({errCode:10001});}else play.call(this);};return p;
 };
 finishHome(h,game);h.advanceTimers(0);assert.equal(h.musicPlayers.length,1);assert(h.musicPlayers[0].paused);
 h.event('TouchStart',{changed:[{id:1,x:10,y:200}]});h.event('TouchEnd',{changed:[{id:1,x:10,y:200}]});
 assert(!h.musicPlayers[0].paused);assert.equal(game.getState().mode,'home');assert.equal(game.getState().modal,null);game.destroy();
});
