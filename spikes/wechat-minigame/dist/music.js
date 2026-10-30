// Generated from demo/music.js by build.mjs. Do not edit.
// Two reusable streaming voices; fades run only while gain is changing.
// Native handoffs get one delayed progress check, never a permanent poll.
const MUSIC_FILES=['star-voyage.mp3','quiet-orbit.mp3','level-complete.mp3'];
function createMusic({createAudio,src,tracks={home:src},volume=.28,fadeMs=1400,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>{},onDiagnostic,retainSilentMusic=false}){
  const voices=new Map();let ducked=false;
  let enabled=false,activated=false,hidden=false,interrupted=false,destroyed=false,reported=false,scene='home',timer=null,handoffTimer=null;
  const wanted=()=>enabled&&activated&&!hidden&&!interrupted&&!destroyed;
  const targetSrc=()=>tracks[scene]??tracks.home??src;
  const level=()=>volume*(ducked?.03:1)*(['play','launch','album','friends','postcard'].includes(scene)?.78:1);
  // Optional development evidence; progress is sampled from host events only.
  function trace(event,v,error){
    if(!onDiagnostic)return;
    try{onDiagnostic({event,scene,wanted:wanted(),enabled,activated,hidden,interrupted,ducked,file:v?.file,requested:v?.requested,started:v?.started,gain:v?.gain,target:v?.to,playerVolume:v?.player.volume,paused:v?.player.paused,currentTime:v?.player.currentTime,duration:v?.player.duration,errCode:error?.errCode});}catch{/* Diagnostics cannot affect playback. */}
  }
  function report(){if(!reported&&!destroyed){reported=true;onError();}}
  function cancelRecovery(v){if(v.recoveryTimer!==null)clearTimer(v.recoveryTimer);v.recoveryTimer=null;}
  function cancelHandoff(){if(handoffTimer!==null)clearTimer(handoffTimer);handoffTimer=null;}
  function pause(v){if(v.file===targetSrc())cancelHandoff();cancelRecovery(v);v.requested=false;v.started=false;v.revision++;trace('pause-request',v);try{v.player.pause();}catch{}}
  function checkHandoff(v){
    cancelHandoff();
    if(!v?.started||!v.requested||!wanted()||typeof v.player.onTimeUpdate!=='function')return;
    const position=v.player.currentTime,progress=v.progressVersion,revision=v.revision;
    if(!Number.isFinite(position))return;
    v.progressPosition=position;
    handoffTimer=setTimer(()=>{
      handoffTimer=null;
      if(!wanted()||v.file!==targetSrc()||v.revision!==revision||!v.requested||!v.started)return;
      // iPhone evidence: paused=false and nonzero volume can coexist with a
      // frozen playhead after the outgoing stream pauses. One pause/play pair
      // mirrors the working music-toggle recovery without changing preferences.
      if(v.progressVersion===progress&&v.player.currentTime===position&&v.recoveries<1){
        trace('handoff-stalled',v);v.recoveries++;pause(v);sync();
      }else trace('handoff-checked',v);
    },2000);handoffTimer?.unref?.();
  }
  function write(v,value){v.gain=Math.max(0,Math.min(1,value));try{v.player.volume=v.gain;}catch{}}
  function stopTimer(){if(timer!==null)clearTimer(timer);timer=null;}
  function tick(){
    timer=null;let moving=false;const t=now();
    for(const v of voices.values()){
      const f=Math.min(1,Math.max(0,(t-v.at)/Math.max(1,v.duration??fadeMs)));
      const ease=f*f*(3-2*f);write(v,v.from+(v.to-v.from)*ease);
      if(f<1&&Math.abs(v.gain-v.to)>.00001)moving=true;
      else{
        write(v,v.to);if(!v.settled){v.settled=true;trace('fade-settled',v);}
        // On iOS, pausing the outgoing InnerAudioContext can freeze the new one.
        // Keep the existing two BGM streams silent/running until a playback gate
        // closes; sync() still pauses both on mute, background or interruption.
        if(v.to===0&&v.requested&&(!wanted()||(!retainSilentMusic&&v!==voices.get(targetSrc())))){pause(v);checkHandoff(voices.get(targetSrc()));}
      }
    }
    if(moving&&wanted()){timer=setTimer(tick,50);timer?.unref?.();}
  }
  function fade(v,to,duration=fadeMs){if(v.to===to)return;v.settled=false;v.from=v.gain;v.to=to;v.at=now();v.duration=duration;}
  function ensure(file){
    if(voices.has(file))return voices.get(file);
    const player=createAudio(),v={player,file,settled:true,gain:0,from:0,to:0,at:now(),requested:false,started:false,revision:0,recoveryTimer:null,recoveries:0,progressVersion:0,progressPosition:undefined};
    player.loop=true;player.autoplay=false;player.volume=0;
    v.failed=error=>{trace('error',v,error);pause(v);write(v,0);v.to=0;report();};
    v.played=()=>{
      trace('play-event',v);
      if(!wanted()||(!v.requested&&targetSrc()!==file&&!retainSilentMusic)){trace('play-rejected',v);try{player.pause();}catch{}return;}
      // A native loop can emit pause -> play without a new application play().
      // Accept the current wanted stream and cancel its now-redundant retry.
      cancelRecovery(v);v.requested=true;v.started=true;v.lastProgressAt=-Infinity;
      if(targetSrc()===file)transition(v);
    };
    v.stopped=event=>{
      trace(event,v);
      // Pause/stop notifications may arrive after this same voice was resumed.
      // Reconcile actual host state, never stop a newer playback for a stale event.
      if(!v.requested||(player.paused===false&&player.ended!==true))return;
      v.requested=false;v.started=false;v.revision++;
      if(wanted()&&targetSrc()===file&&v.recoveries<1){
        v.recoveryTimer=setTimer(()=>{v.recoveryTimer=null;if(wanted()&&targetSrc()===file){v.recoveries++;sync();}},120);
        v.recoveryTimer?.unref?.();
      }
    };
    v.paused=()=>v.stopped('pause-event');v.stoppedByHost=()=>v.stopped('stop-event');v.ended=()=>v.stopped('ended-event');
    if(player.onError){
      player.onError(v.failed);player.onPlay?.(v.played);
      player.onPause?.(v.paused);player.onStop?.(v.stoppedByHost);player.onEnded?.(v.ended);
    }else{
      player.addEventListener('error',v.failed);player.addEventListener('playing',v.played);
      player.addEventListener('pause',v.paused);player.addEventListener('ended',v.ended);
    }
    if(onDiagnostic||typeof player.onTimeUpdate==='function'){
      v.lastProgressAt=-Infinity;
      v.progress=()=>{
        const position=player.currentTime;
        if(Number.isFinite(position)&&position!==v.progressPosition){v.progressPosition=position;v.progressVersion++;}
        if(onDiagnostic){const t=now();if(t-v.lastProgressAt>=2000){v.lastProgressAt=t;trace('time-update',v);}}
      };
      if(onDiagnostic)v.waiting=()=>trace('waiting',v);
      if(player.onError){player.onTimeUpdate?.(v.progress);if(v.waiting)player.onWaiting?.(v.waiting);}
      else{player.addEventListener('timeupdate',v.progress);if(v.waiting)player.addEventListener('waiting',v.waiting);}
    }
    player.src=file;voices.set(file,v);return v;
  }
  function transition(current){
    for(const v of voices.values())fade(v,v===current?level():0);
    if(timer===null)tick();
  }
  function sync(){
    if(!wanted()){
      cancelHandoff();stopTimer();for(const v of voices.values()){pause(v);write(v,0);v.from=v.to=0;}return;
    }
    try{
      const current=ensure(targetSrc());
      // Native playback can be suspended independently of our last play() call.
      // Do not duplicate a pending start; reconcile only a previously started voice.
      if(current.requested&&current.started&&current.player.paused===true){current.requested=false;current.started=false;current.revision++;}
      if(!current.requested){
        cancelRecovery(current);
        current.requested=true;const token=++current.revision;
        trace('play-request',current);
        const result=current.player.play();
        if(result?.then)result.then(()=>{if(!wanted()){try{current.player.pause();}catch{}}else if(token===current.revision)current.played();},()=>{if(token===current.revision&&!destroyed)current.failed();});
        else if(!current.player.onPlay)current.played();
      }
      // Keep the outgoing track audible until the new stream actually starts.
      if(current.started)transition(current);
    }catch{report();}
  }
  function renew(){for(const v of voices.values())v.recoveries=0;sync();}
  return {
    activate(){activated=true;renew();},
    setScene(value){if(scene!==value){cancelHandoff();scene=value;trace('scene');renew();}},
    setVolume(value){if(Number.isFinite(value)){volume=Math.max(0,Math.min(1,value));sync();}},
    setDucked(value){
      if(ducked===!!value)return;ducked=!!value;
      for(const v of voices.values())fade(v, wanted()&&v.started&&v===voices.get(targetSrc())?level():0,ducked?90:800);
      if(wanted()&&timer===null)tick();
      if(!ducked)sync();
    },
    setEnabled(value){enabled=!!value;renew();},
    setHidden(value){hidden=!!value;renew();},
    setInterrupted(value){interrupted=!!value;renew();},
    destroy(){
      destroyed=true;sync();
      for(const v of voices.values()){
        const p=v.player;
        if(p.offError){p.offError(v.failed);p.offPlay?.(v.played);p.offPause?.(v.paused);p.offStop?.(v.stoppedByHost);p.offEnded?.(v.ended);}
        else{p.removeEventListener?.('error',v.failed);p.removeEventListener?.('playing',v.played);p.removeEventListener?.('pause',v.paused);p.removeEventListener?.('ended',v.ended);}
        if(v.progress){
          if(p.onError){p.offTimeUpdate?.(v.progress);if(v.waiting)p.offWaiting?.(v.waiting);}
          else{p.removeEventListener?.('timeupdate',v.progress);if(v.waiting)p.removeEventListener?.('waiting',v.waiting);}
        }
        try{p.destroy?.();if(!p.destroy){p.removeAttribute?.('src');p.load?.();}}catch{}
      }
      voices.clear();
    },
  };
}

module.exports={MUSIC_FILES,createMusic};
