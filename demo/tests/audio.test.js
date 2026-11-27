import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameAudio} from '../audio.js';
import {createMusic} from '../music.js';
import {createSound,materialSamples} from '../sound.js';
import {decodeSave} from '../storage.js';

function clock(){let time=0,id=0;const timers=new Map();return {now:()=>time,setTimer:(f,ms)=>{timers.set(++id,{f,at:time+ms});return id;},clearTimer:id=>timers.delete(id),step(ms){time+=ms;for(const [id,t] of [...timers])if(t.at<=time){timers.delete(id);t.f();}},timers};}
function musicFixture(){
 const c=clock(),players=[];
 const music=createMusic({...c,tracks:{home:'home.mp3',play:'play.mp3',album:'play.mp3'},createAudio(){const p={plays:0,paused:true,play(){this.plays++;this.paused=false;},pause(){this.paused=true;},addEventListener(){},removeEventListener(){}};players.push(p);return p;}});
 music.setEnabled(true);music.activate();return {c,music,players};
}
test('scene crossfade overlaps two bounded voices; rapid reversals reuse players and settle without timers',()=>{
 const {c,music,players}=musicFixture();c.step(1400);assert.equal(players[0].volume,.28);
 music.setScene('play');assert.equal(players.length,2);assert.equal(players[1].volume,0);assert(!players[0].paused);
 c.step(700);assert(players[0].volume>0&&players[0].volume<.28);assert(players[1].volume>0&&players[1].volume<.28);
 music.setScene('home');c.step(500);music.setScene('play');c.step(1400);
 assert.equal(players.length,2);assert(players[0].paused);assert.equal(players[1].volume,.28*.78);assert.equal(c.timers.size,0);
 const plays=players[1].plays;music.setScene('album');assert.equal(players[1].plays,plays);
 music.destroy();assert.equal(c.timers.size,0);assert(players.every(p=>p.paused));
});
test('muting or hiding halfway through fade cancels both streams; interrupted resume respects all gates',()=>{
 const {c,music,players}=musicFixture();c.step(1400);music.setScene('play');c.step(200);music.setHidden(true);
 assert(players.every(p=>p.paused&&p.volume===0));assert.equal(c.timers.size,0);
 music.setInterrupted(true);music.setHidden(false);assert(players.every(p=>p.paused));
 music.setEnabled(false);music.setInterrupted(false);assert(players.every(p=>p.paused));
 music.setEnabled(true);c.step(1400);assert.equal(players[1].volume,.28*.78);music.destroy();
});
test('old muted saves remain muted for both buses; independent preferences survive decode',()=>{
 assert.equal(decodeSave(JSON.stringify({schema:1,sound:false})).save.music,false);
 const s=decodeSave(JSON.stringify({schema:1,sound:false,music:true})).save;assert.equal(s.sound,false);assert.equal(s.music,true);
 assert.equal(decodeSave(JSON.stringify({schema:1})).save.music,true);
});
function soundFixture(onError=()=>{}){
 const c=clock(),sources=[],gains=[],pans=[],buffers=[];let creates=0;
 const ctx={state:'running',get currentTime(){return c.now()/1000;},destination:{},close(){},
  createGain(){const n={gain:{setValueAtTime(v){n.value=v;}},connect(){},disconnect(){}};gains.push(n);return n;},
  createStereoPanner(){const n={pan:{setValueAtTime(v){n.value=v;}},connect(){},disconnect(){}};pans.push(n);return n;},
  createBuffer(ch,n,rate){const b={duration:n/rate,data:new Float32Array(n),getChannelData(){return this.data;}};buffers.push(b);return b;},
  createBufferSource(){const s={connect(){},start(){},stop(){this.stopped=true;},disconnect(){this.disconnected=true;}};sources.push(s);return s;}};
 const sound=createSound({createContext:()=>{creates++;return ctx;},now:c.now,setTimer:c.setTimer,clearTimer:c.clearTimer,onError});sound.setEnabled(true);
 return {c,sound,sources,gains,pans,buffers,ctx,get creates(){return creates;}};
}
test('material PCM is deterministic, finite, bounded and ends softly',()=>{
 for(const type of ['wood','paper','cloth','turn','snap','buckle','settle']){
  const pcm=materialSamples(type);assert.deepEqual(pcm,materialSamples(type));assert(pcm.every(Number.isFinite));
  assert(Math.max(...pcm.map(Math.abs))<.35);assert(Math.abs(pcm[0])<.001);assert(Math.abs(pcm.at(-1))<.001);
 }
});
test('rapid taps are throttled, buffers reused, four voices max, pan restrained, mute stops active tails',()=>{
 const f=soundFixture();assert(f.sound.play('pick',{pan:10}));
 for(let i=0;i<30;i++)assert.equal(f.sound.play('pick'),false);
 assert.equal(f.sources.length,1);assert.equal(f.pans[0].value,.45);
 for(const type of ['page','ui','cabin-hold']){f.c.step(40);assert(f.sound.play(type));}
 assert.equal(f.sources.length,4);f.c.step(40);assert.equal(f.sound.play('full'),false);
 f.c.step(700);assert(f.sound.play('pick'));assert.equal(f.buffers.length,4);assert.equal(f.gains.length,4);assert.equal(f.creates,1);
 f.sound.setEnabled(false);assert(f.sources.every(s=>s.stopped));assert(!f.sound.play('ui'));
 f.sound.setEnabled(true);f.sound.setInterrupted(true);assert(!f.sound.play('ui'));f.sound.setInterrupted(false);assert(f.sound.play('ui'));
 f.sound.destroy();assert(!f.sound.play('ui'));
});
test('unavailable audio reports once and never throws into gameplay',()=>{
 let errors=0;const s=createSound({createContext(){throw Error('unsupported');},onError:()=>errors++});s.setEnabled(true);
 assert.equal(s.play('drop'),false);assert.equal(s.play('drop'),false);assert.equal(errors,1);s.destroy();
});
test('a slow incoming stream cannot silence the outgoing track before playback starts',async()=>{
 const c=clock(),players=[];let start;
 const music=createMusic({...c,tracks:{home:'a',play:'b'},createAudio(){const second=players.length>0,p={plays:0,play(){this.plays++;if(second)return new Promise(resolve=>start=resolve);},pause(){},addEventListener(){},removeEventListener(){}};players.push(p);return p;}});
 music.setEnabled(true);music.activate();c.step(200);music.setScene('play');c.step(3000);
 assert.equal(players[0].volume,.28);assert.equal(players[1].volume,0);
 start();await Promise.resolve();c.step(700);assert(players.every(p=>p.volume>0));c.step(700);assert.equal(players[0].volume,0);music.destroy();
});

test('fast pick then snap preserves landing feedback, while repeated landings remain throttled',()=>{
 const f=soundFixture();assert(f.sound.play('pick'));f.c.step(10);assert(f.sound.play('drop'));
 assert.equal(f.sources.length,2);assert.notEqual(f.sources[0].buffer,f.sources[1].buffer);
 for(const kind of ['drop','board','crew-seat'])assert.equal(f.sound.play(kind),false);
 f.c.step(80);assert(f.sound.play('board'));assert.equal(f.buffers.length,2);f.sound.destroy();
});

test('snap and paper have an early contact followed by a quieter, nonzero acoustic body',()=>{
 const rms=values=>Math.sqrt(values.reduce((sum,x)=>sum+x*x,0)/values.length);
 for(const kind of ['snap','paper']){
  const pcm=materialSamples(kind),attack=rms(pcm.slice(0,Math.round(.025*22050))),body=rms(pcm.slice(Math.round(.05*22050),Math.round(.15*22050))),tail=rms(pcm.slice(-220));
  assert(attack>body);assert(body>.002);assert(tail<body*.1);
 }
});

test('rotation has a softer onset and lower playback gain than paper or landing',()=>{
 const rms=values=>Math.sqrt(values.reduce((sum,x)=>sum+x*x,0)/values.length);
 const turn=materialSamples('turn'),paper=materialSamples('paper');
 assert(rms(turn.slice(0,441))<rms(paper.slice(0,441))*.55);
 assert(rms(turn.slice(1103,3308))>.002,'rotation retains an audible warm body');
 const f=soundFixture();assert(f.sound.play('rotate'));assert.equal(f.gains[0].value,.65*.5);
 assert.deepEqual(f.buffers[0].data,turn);f.c.step(120);assert(f.sound.play('page'));
 assert.equal(f.gains[1].value,.65*.7);assert.notEqual(f.buffers[0],f.buffers[1]);f.sound.destroy();
});

test('victory ducks within 100 ms, plays one reusable non-looping jingle plus launch, then restores BGM',()=>{
 const f=victoryFixture();f.audio.play('win');f.audio.setScene('launch');f.c.step(100);
 const bgm=f.players.find(p=>p.loop),jingle=f.players.find(p=>!p.loop);
 assert(Math.abs(bgm.volume-.28*.78*.03)<1e-9);assert.equal(jingle.plays,1);assert.equal(jingle.loop,false);assert.equal(jingle.volume,.60);
 assert.equal(f.sfx.gains[0].value,.65*.65);
 assert(f.sfx.buffers.some(b=>b.duration===2.9));assert.equal(f.audio.play('full'),false);
 f.c.step(2900);assert(!jingle.paused);jingle.events.ended();f.c.step(800);
 assert.equal(bgm.volume,.28*.78);f.audio.setScene('chapter');f.c.step(1400);
 f.audio.setScene('play');f.audio.play('win');assert.equal(jingle.plays,2);assert.equal(jingle.currentTime,0);
 f.audio.destroy();assert.equal(f.c.timers.size,0);assert(f.players.every(p=>p.paused));
});

test('shorter departure preserves the reward tail without blocking the next puzzle',()=>{
 for(const destination of ['chapter','reward','postcard']){
  const f=victoryFixture();f.audio.play('win');f.audio.setScene('launch');f.c.step(2400);
  const jingle=f.players.find(p=>!p.loop);f.audio.setScene(destination);
  assert(!jingle.paused,destination);assert.equal(jingle.plays,1);
  f.c.step(600);jingle.events.ended();f.c.step(800);
  assert(jingle.paused);assert(f.players.some(p=>p.loop&&p.volume>0.1));f.audio.destroy();
 }
 const f=victoryFixture();f.audio.play('win');f.audio.setScene('launch');f.c.step(2400);
 f.audio.setScene('chapter');f.audio.setScene('play');
 assert(f.players.find(p=>!p.loop).paused,'starting another puzzle cuts the old reward tail');
 assert(f.sfx.sources.at(-1).stopped);f.audio.destroy();
});

test('victory respects SFX mute, leaves music preference intact, and never replays on foregrounding',()=>{
 for(const gate of ['mute','hidden','interrupted','navigate','destroy']){
  const f=victoryFixture();f.audio.play('win');f.audio.setScene('launch');f.c.step(100);
  const jingle=f.players.find(p=>!p.loop);
  if(gate==='mute')f.audio.setPreferences({music:true,sound:false});
  if(gate==='hidden'){f.audio.setHidden(true);f.audio.setHidden(false);}
  if(gate==='interrupted'){f.audio.setInterrupted(true);f.audio.setInterrupted(false);}
  if(gate==='navigate')f.audio.setScene('home');
  if(gate==='destroy')f.audio.destroy();
  f.c.step(4000);assert(jingle.paused,gate);assert.equal(jingle.plays,1);f.audio.destroy();
 }
 const f=victoryFixture();f.audio.setPreferences({music:false,sound:true});f.audio.play('win');
 assert(f.players.filter(p=>p.loop).every(p=>p.paused));assert(!f.players.find(p=>!p.loop).paused);
 f.audio.destroy();
});

test('failed or late victory playback cannot leave BGM ducked or resurrect a canceled reward',async()=>{
 const f=victoryFixture();const jingle=f.players.find(p=>!p.loop);let reject;
 jingle.play=function(){this.plays++;return new Promise((_,r)=>reject=r);};
 f.audio.play('win');f.audio.setScene('launch');f.c.step(100);reject(Error('decode'));await Promise.resolve();f.c.step(800);
 assert.equal(f.players.find(p=>p.loop).volume,.28*.78);
 let resolve;jingle.play=function(){return new Promise(r=>resolve=r);};
 f.audio.play('win');f.c.step(3200);f.c.step(800);resolve();await Promise.resolve();assert(jingle.paused);
 assert.equal(f.players.find(p=>p.loop).volume,.28*.78);f.audio.destroy();
});

test('launch has priority in a saturated SFX pool, stays bounded, and releases its own tail',()=>{
 const f=soundFixture();for(const kind of ['pick','ui','page','cabin-hold']){f.c.step(40);f.sound.play(kind);}
 assert(f.sound.play('launch'));assert.equal(f.gains.length,4);assert(f.sources.some(s=>s.stopped));
 const pcm=materialSamples('launch');assert(pcm.every(Number.isFinite));assert(Math.max(...pcm.map(Math.abs))<.35);
 f.sound.stop('launch');assert(f.sources.at(-1).stopped);f.sound.destroy();
});

function victoryFixture(){
 const c=clock(),sfx=soundFixture(),players=[];
 const audio=createGameAudio({...c,resolve:x=>x,createContext:()=>sfx.ctx,createAudio(){
   const p={events:{},paused:true,plays:0,play(){this.plays++;this.paused=false;},pause(){this.paused=true;},addEventListener(k,f){this.events[k]=f;},removeEventListener(k){delete this.events[k];}};
   players.push(p);return p;
 }});
 audio.setPreferences({music:true,sound:true});audio.setScene('play');audio.activate();c.step(1400);
 return {c,audio,players,sfx};
}


test('engine audio warms in bounded chunks without playing and is reused on victory',()=>{
 const f=soundFixture();f.sound.prewarmLaunch();f.sound.prewarmLaunch();
 assert.equal(f.c.timers.size,1);assert.equal(f.sources.length,0);assert.equal(f.buffers.length,0);
 f.c.step(8);assert.equal(f.buffers.length,0,'first task must not synthesize the whole engine');
 for(let i=0;i<40;i++)f.c.step(8);
 assert.equal(f.c.timers.size,0);assert.equal(f.sources.length,0);assert.equal(f.buffers.length,1);
 assert.deepEqual(f.buffers[0].data,materialSamples('launch'),'warming preserves the approved waveform');
 assert(f.sound.play('launch'));assert.equal(f.buffers.length,1);assert.equal(f.sources[0].buffer,f.buffers[0]);f.sound.destroy();
});
test('muting, hiding and destruction cancel pending engine preparation; early victory finishes one buffer',()=>{
 for(const stop of [s=>s.setEnabled(false),s=>s.setHidden(true),s=>s.setInterrupted(true),s=>s.destroy()]){
  const f=soundFixture();f.sound.prewarmLaunch();f.c.step(8);stop(f.sound);assert.equal(f.c.timers.size,0);f.c.step(1000);assert.equal(f.buffers.length,0);assert.equal(f.sources.length,0);f.sound.destroy();
 }
 const f=soundFixture();f.sound.prewarmLaunch();f.c.step(8);assert(f.sound.play('launch'));assert.equal(f.c.timers.size,0);
 assert.equal(f.buffers.length,1);assert.deepEqual(f.buffers[0].data,materialSamples('launch'));f.sound.destroy();
});

test('unsupported engine prewarm is attempted once, never retried every render',()=>{
 let attempts=0,errors=0;const c=clock(),sound=createSound({...c,createContext(){attempts++;throw Error('unavailable');},onError:()=>errors++});
 sound.setEnabled(true);for(let i=0;i<120;i++)sound.prewarmLaunch();
 assert.equal(attempts,1);assert.equal(errors,1);assert.equal(c.timers.size,0);sound.destroy();
});

test('an unexpected native pause is reconciled, with one bounded retry and no muted resurrection',()=>{
 const c=clock(),players=[];
 const music=createMusic({...c,tracks:{home:'a',play:'b'},createAudio(){
  const p={paused:true,plays:0,events:{},play(){this.paused=false;this.plays++;this.events.play?.();},pause(){this.paused=true;this.events.pause?.();},
   onPlay(f){this.events.play=f;},offPlay(){delete this.events.play;},onError(f){this.events.error=f;},offError(){delete this.events.error;},
   onPause(f){this.events.pause=f;},offPause(){delete this.events.pause;},onStop(f){this.events.stop=f;},offStop(){delete this.events.stop;},onEnded(f){this.events.ended=f;},offEnded(){delete this.events.ended;}};
  players.push(p);return p;
 }});
 music.setEnabled(true);music.activate();c.step(1400);const p=players[0];
 const interrupt=()=>{p.paused=true;p.events.pause?.();};
 interrupt();c.step(200);assert.equal(p.plays,2,'resume a platform pause without waiting for another touch');
 interrupt();c.step(1000);assert.equal(p.plays,2,'do not fight a host that keeps pausing audio');
 music.activate();assert.equal(p.plays,3,'a new gesture can retry');
 interrupt();music.setEnabled(false);c.step(1000);assert.equal(p.plays,3,'mute cancels scheduled recovery');
 music.setEnabled(true);c.step(1400);music.setScene('play');c.step(1400);
 const n=p.plays;p.events.pause?.();c.step(500);assert.equal(p.plays,n,'outgoing track stays paused');
 music.destroy();assert.equal(c.timers.size,0);assert(players.every(p=>Object.keys(p.events).length===0));
});

test('victory restoration reconciles a paused current BGM even without a pause event',()=>{
 const f=victoryFixture();f.audio.play('win');f.audio.setScene('launch');f.c.step(100);
 const bgm=f.players.find(p=>p.loop),jingle=f.players.find(p=>!p.loop),plays=bgm.plays;
 bgm.paused=true; // Host suspended this voice while the reward used another stream.
 jingle.events.ended();f.c.step(1600);
 assert.equal(bgm.plays,plays+1);assert(!bgm.paused);assert.equal(bgm.volume,.28*.78);
 f.audio.setScene('chapter');f.c.step(1400);f.audio.setScene('play');f.c.step(1400);
 assert(!bgm.paused);assert.equal(bgm.volume,.28*.78);f.audio.destroy();
});

test('a canceled victory timeout cannot stop the next reward',()=>{
 const f=victoryFixture();f.audio.play('win');
 const old=[...f.c.timers.values()].find(t=>t.at===f.c.now()+3200).f;
 f.audio.setScene('home');f.audio.setScene('play');f.audio.play('win');f.c.step(100);
 old();assert(!f.players.find(p=>!p.loop).paused,'late timer belongs to the old celebration');
 f.c.step(100);assert(Math.abs(f.players.find(p=>p.loop).volume-.28*.78*.03)<1e-9);f.audio.destroy();
});

test('foreground and audio-interruption end resume the SFX context without waiting for a tap',()=>{
 for(const state of ['suspended','interrupted']){
  const f=soundFixture();f.sound.play('pick');let resumes=0;f.ctx.resume=()=>{resumes++;f.ctx.state='running';};
  f.sound.setHidden(true);f.ctx.state=state;f.sound.setHidden(false);assert.equal(resumes,1);
  f.sound.setInterrupted(true);f.ctx.state=state;f.sound.setInterrupted(false);assert.equal(resumes,2);
  f.sound.setEnabled(false);f.ctx.state=state;f.sound.setHidden(true);f.sound.setHidden(false);assert.equal(resumes,2,'mute wins');f.sound.destroy();
 }
});


test('first SFX resumes a host without context state, including a context created by prewarm',()=>{
 for(const prewarm of [false,true]){
  const f=soundFixture(),events=[];delete f.ctx.state;
  f.ctx.resume=()=>{events.push('resume');};
  const createSource=f.ctx.createBufferSource;
  f.ctx.createBufferSource=()=>{const source=createSource();source.start=()=>events.push('start');return source;};
  f.sound.activate();assert.equal(f.creates,0,'activation keeps lazy context creation');
  if(prewarm){f.sound.prewarmLaunch();assert.equal(f.sources.length,0);}
  assert(f.sound.play('pick'));assert.deepEqual(events,['resume','start']);
  assert.equal(f.creates,1);assert.equal(f.sound.play('pick'),false,'first sound retains throttling');f.sound.destroy();
 }
});

test('state-less SFX contexts never resume or start behind a playback gate',()=>{
 for(const gate of [s=>s.setEnabled(false),s=>s.setHidden(true),s=>s.setInterrupted(true),s=>s.destroy()]){
  const f=soundFixture();delete f.ctx.state;let resumes=0;
  f.ctx.resume=()=>{resumes++;};f.sound.prewarmLaunch();gate(f.sound);
  f.sound.activate();f.sound.prewarmLaunch();assert.equal(f.sound.play('pick'),false);
  f.c.step(1000);assert.equal(resumes,0);assert.equal(f.sources.length,0);f.sound.destroy();
 }
});

test('first SFX handles thrown and rejected resume without unhandled rejections or deferred playback',async()=>{
 for(const failure of ['throw','reject']){
  let errors=0;const f=soundFixture(()=>errors++);delete f.ctx.state;
  f.ctx.resume=()=>{if(failure==='throw')throw Error('resume unavailable');return Promise.reject(Error('resume unavailable'));};
  assert.doesNotThrow(()=>f.sound.play('pick'));await Promise.resolve();
  assert.equal(errors,1);assert.equal(f.sources.length,1);
  f.sound.setEnabled(false);await new Promise(resolve=>setImmediate(resolve));
  assert(f.sources.every(source=>source.stopped));assert.equal(f.sources.length,1);f.sound.destroy();
 }
});

test('asynchronous native playback keeps outgoing music until onPlay and records fade state',()=>{
 const c=clock(),players=[],events=[];
 const music=createMusic({...c,tracks:{home:'home',play:'quiet'},onDiagnostic:state=>events.push(state),createAudio(){
  const p={paused:true,currentTime:0,events:{},plays:0,
   play(){this.plays++;},pause(){this.paused=true;this.events.pause?.();},
   onPlay(f){this.events.play=f;},onPause(f){this.events.pause=f;},onError(f){this.events.error=f;},
   start(){this.paused=false;this.events.play();}};
  players.push(p);return p;
 }});
 music.setEnabled(true);music.activate();assert.equal(players[0].volume,0);
 players[0].start();c.step(1400);assert.equal(players[0].volume,.28);
 music.setScene('play');c.step(3000);
 assert.equal(players[0].volume,.28);assert.equal(players[1].volume,0);
 assert(events.some(e=>e.event==='play-request'&&e.scene==='play'&&!e.started));
 players[1].start();c.step(700);assert(players.every(p=>p.volume>0));c.step(700);
 assert.equal(players[1].volume,.28*.78);assert(players[0].paused);
 assert(events.some(e=>e.event==='fade-settled'&&e.file==='quiet'&&e.started&&!e.paused&&e.gain===.28*.78));
 music.destroy();assert.equal(c.timers.size,0);
});

test('diagnostic observer failures cannot change music playback or mute gates',()=>{
 const c=clock(),p={play(){},pause(){},addEventListener(){},removeEventListener(){}};
 const music=createMusic({...c,src:'home',createAudio:()=>p,onDiagnostic(){throw Error('observer failed');}});
 assert.doesNotThrow(()=>{music.setEnabled(true);music.activate();c.step(1400);});
 assert.equal(p.volume,.28);music.setEnabled(false);assert.equal(p.volume,0);music.destroy();assert.equal(c.timers.size,0);
});


// Native event order from the iPhone log: pause -> play at time 0,
// without an application play() between them. The host is already resuming.
function nativeLoopFixture(onDiagnostic,options={}){
 const c=clock(),players=[];
 const music=createMusic({...c,...options,tracks:{home:'home',play:'quiet'},onDiagnostic,createAudio(){
  const p={paused:true,currentTime:0,duration:18.82353,events:{},plays:0,pauses:0,
   play(){this.plays++;this.paused=false;this.events.play?.();},
   pause(){this.pauses++;this.paused=true;this.events.pause?.();},
   onPlay(f){this.events.play=f;},offPlay(){delete this.events.play;},
   onPause(f){this.events.pause=f;},offPause(){delete this.events.pause;},
   onError(f){this.events.error=f;},offError(){delete this.events.error;},
   onTimeUpdate(f){this.events.timeupdate=f;},offTimeUpdate(){delete this.events.timeupdate;},
   onWaiting(f){this.events.waiting=f;},offWaiting(){delete this.events.waiting;}};
  players.push(p);return p;
 }});
 music.setEnabled(true);music.activate();c.step(1400);return {c,music,players};
}

test('native self-resume at a loop boundary is accepted without pausing or replaying the current track',()=>{
 const {c,music,players}=nativeLoopFixture(),p=players[0];
 for(let i=0;i<3;i++){
  p.currentTime=18.8;p.paused=true;p.events.pause();
  c.step(2);p.currentTime=0;p.paused=false;p.events.play();
  assert.equal(p.pauses,0,'do not cut off a host-owned restart');
  c.step(200);assert.equal(p.plays,1,'cancel redundant recovery once playback has resumed');
  assert.equal(p.volume,.28);assert.equal(c.timers.size,0);
 }
 music.destroy();assert.equal(c.timers.size,0);
});

test('unsolicited native play cannot resurrect muted, hidden, interrupted, destroyed or outgoing music',()=>{
 for(const gate of ['mute','hidden','interrupted','destroy','outgoing']){
  const {c,music,players}=nativeLoopFixture(),p=players[0],latePlay=p.events.play;
  p.paused=true;p.events.pause();
  if(gate==='mute')music.setEnabled(false);
  if(gate==='hidden')music.setHidden(true);
  if(gate==='interrupted')music.setInterrupted(true);
  if(gate==='destroy')music.destroy();
  if(gate==='outgoing'){music.setScene('play');c.step(1400);}
  const plays=p.plays;p.paused=false;latePlay();
  assert(p.paused,gate);c.step(200);assert.equal(p.plays,plays,gate);music.destroy();
 }
});

test('host self-resume preserves the one retry for a later genuine interruption',()=>{
 const {c,music,players}=nativeLoopFixture(),p=players[0];
 p.paused=true;p.events.pause();p.paused=false;p.events.play();c.step(200);
 p.paused=true;p.events.pause();c.step(200);
 assert.equal(p.plays,2,'a canceled retry must not consume the recovery allowance');
 p.paused=true;p.events.pause();c.step(200);
 assert.equal(p.plays,2,'actual application retries remain bounded');music.destroy();
});

test('opt-in progress diagnostics sample host time and volume without timers and unsubscribe on destruction',()=>{
 const events=[],{c,music,players}=nativeLoopFixture(state=>events.push(state)),p=players[0];
 assert.equal(typeof p.events.timeupdate,'function');assert.equal(typeof p.events.waiting,'function');
 p.currentTime=1.4;p.volume=.19;p.events.timeupdate();
 let progress=events.filter(e=>e.event==='time-update');assert.equal(progress.length,1);
 assert.equal(progress[0].currentTime,1.4);assert.equal(progress[0].playerVolume,.19);assert.equal(progress[0].duration,18.82353);
 p.currentTime=1.6;p.events.timeupdate();assert.equal(events.filter(e=>e.event==='time-update').length,1,'bound log traffic');
 c.step(2000);p.currentTime=3.4;p.events.timeupdate();
 assert.equal(events.filter(e=>e.event==='time-update').length,2);
 p.events.waiting();assert(events.some(e=>e.event==='waiting'));
 assert.equal(c.timers.size,0,'observation adds no polling');
 music.destroy();assert.deepEqual(Object.keys(p.events),[]);
 const plain=nativeLoopFixture();assert.equal(typeof plain.players[0].events.timeupdate,'function','native progress supports recovery without diagnostic logging');assert.equal(plain.players[0].events.waiting,undefined);plain.music.destroy();
});

test('handoff recovers a native stream whose progress freezes while paused remains false',()=>{
 const events=[],{c,music,players}=nativeLoopFixture(state=>events.push(state));
 music.setScene('play');const p=players[1];p.currentTime=1.4111;c.step(1400);
 assert(players[0].paused);assert(!p.paused);assert.equal(p.volume,.28*.78);
 p.events.timeupdate(); // Repeating the frozen position is not progress.
 c.step(2000);assert.equal(p.plays,2,'recover the logged stall without waiting for a user toggle');
 assert.equal(p.pauses,1,'pause before resuming a host that still claims to be playing');
 assert(events.some(e=>e.event==='handoff-stalled'));
 c.step(10000);assert.equal(p.plays,2,'no permanent polling or retry loop');
 assert.equal(c.timers.size,0);music.destroy();
});

test('handoff check leaves advancing and looping native music uninterrupted',()=>{
 for(const loop of [false,true]){
  const {c,music,players}=nativeLoopFixture();music.setScene('play');const p=players[1];
  p.currentTime=1.4;c.step(1400);
  p.currentTime=loop?0:2.4;p.events.timeupdate?.();
  // A loop may happen to return to the sampled position by check time.
  if(loop){p.currentTime=1.4;p.events.timeupdate?.();}
  c.step(2000);assert.equal(p.plays,1);assert.equal(p.pauses,0);
  assert.equal(c.timers.size,0);music.destroy();
 }
});

test('handoff recovery is canceled by playback gates and a newer destination',()=>{
 for(const gate of ['mute','hidden','interrupted','destroy','scene']){
  const {c,music,players}=nativeLoopFixture();music.setScene('play');const p=players[1];
  p.currentTime=1.4;c.step(1400);
  if(gate==='mute')music.setEnabled(false);
  if(gate==='hidden')music.setHidden(true);
  if(gate==='interrupted')music.setInterrupted(true);
  if(gate==='destroy')music.destroy();
  if(gate==='scene')music.setScene('home');
  c.step(2000);assert.equal(p.plays,1,gate);music.destroy();assert.equal(c.timers.size,0,gate);
 }
});


test('retained silent BGM avoids outgoing pause in both directions and reuses two streams',()=>{
 const {c,music,players}=nativeLoopFixture(undefined,{retainSilentMusic:true});
 for(const scene of ['play','home','play','home']){
  music.setScene(scene);c.step(700);assert(players.every(p=>p.volume>0),'crossfade overlaps');c.step(700);
  const current=players[scene==='home'?0:1],old=players[scene==='home'?1:0];
  assert.equal(old.volume,0);assert(!old.paused);assert.equal(current.volume,scene==='home'?.28:.28*.78);
  assert(players.every(p=>p.pauses===0),'do not trigger the native cross-player pause fault');
  assert.equal(players.length,2);assert.equal(c.timers.size,0,'no permanent fade or recovery polling');
 }
 assert(players.every(p=>p.plays===1),'revisit a track without restarting it');music.destroy();
});

test('retained silent BGM accepts native loop restart without pausing the audible stream',()=>{
 const {c,music,players}=nativeLoopFixture(undefined,{retainSilentMusic:true});
 music.setScene('play');c.step(1400);const old=players[0],current=players[1],pauses=old.pauses;
 old.paused=true;old.events.pause();old.paused=false;old.events.play();c.step(200);
 assert.equal(old.pauses,pauses);assert.equal(old.volume,0);assert.equal(old.plays,1);
 assert.equal(current.pauses,0);assert.equal(current.plays,1);assert.equal(current.volume,.28*.78);
 music.destroy();assert.equal(c.timers.size,0);
});

test('retained silent BGM still pauses every stream at mute, background, interruption and destruction',()=>{
 for(const gate of ['mute','hidden','interrupted','destroy']){
  const {c,music,players}=nativeLoopFixture(undefined,{retainSilentMusic:true});music.setScene('play');c.step(1400);
  const late=players.map(p=>p.events.play);
  if(gate==='mute')music.setEnabled(false);
  if(gate==='hidden')music.setHidden(true);
  if(gate==='interrupted')music.setInterrupted(true);
  if(gate==='destroy')music.destroy();
  assert(players.every(p=>p.paused&&p.volume===0),gate);
  for(let i=0;i<players.length;i++){players[i].paused=false;late[i]();assert(players[i].paused,gate);}
  c.step(5000);assert.equal(c.timers.size,0);music.destroy();
 }
});

test('silent dock follows saved audio preferences again after entering a route',()=>{
 const c=clock(),players=[];
 const audio=createGameAudio({...c,silentHome:true,resolve:file=>file,createContext:()=>null,createAudio(){
   const player={paused:true,play(){this.paused=false;},pause(){this.paused=true;},addEventListener(){},removeEventListener(){}};
   players.push(player);return player;
 }});
 const preferences={music:true,sound:false};
 audio.setPreferences(preferences);audio.activate();audio.setScene('home');c.step(1500);
 assert.equal(players.length,0);
 audio.setScene('chapter');c.step(1500);assert(players.some(p=>!p.paused));
 audio.setScene('home');c.step(1500);assert(players.every(p=>p.paused));
 assert.deepEqual(preferences,{music:true,sound:false});audio.destroy();
});
