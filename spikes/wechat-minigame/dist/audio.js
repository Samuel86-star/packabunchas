// Generated from demo/audio.js by build.mjs. Do not edit.
const {createMusic}=require('./music.js');
const {createSound}=require('./sound.js');
// Shared browser/WeChat orchestration. One reusable victory stream, two BGM
// streams, and four cached SFX voices; no decoding or synthesis in render().
function createGameAudio({createAudio,createContext,resolve,now,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>{},onDiagnostic,retainSilentMusic=false,silentHome=false}){
  const voyage=resolve('star-voyage.mp3'),quiet=resolve('quiet-orbit.mp3');
  const music=createMusic({createAudio,tracks:{home:voyage,chapter:voyage,play:quiet,album:quiet,friends:quiet,postcard:quiet,launch:quiet,arrival:quiet},now,setTimer,clearTimer,onError,onDiagnostic,retainSilentMusic});
  const sound=createSound({createContext,now,setTimer,clearTimer,onError});
  let player=null,timer=null,active=false,enabled=false,hidden=false,interrupted=false,destroyed=false,scene='home',revision=0,reported=false;
  const allowed=()=>enabled&&!hidden&&!interrupted&&!destroyed;
  function stopVictory(){
    active=false;revision++;if(timer!==null)clearTimer(timer);timer=null;
    try{player?.pause();}catch{}sound.stop('launch');music.setDucked(false);
  }
  function failed(){stopVictory();if(!reported&&!destroyed){reported=true;onError();}}
  function played(){if(!active||!allowed())try{player?.pause();}catch{}}
  function ensure(){
    if(player)return player;
    const p=createAudio();player=p;p.loop=false;p.autoplay=false;p.preload='auto';p.volume=.60;
    if(p.onError){p.onError(failed);p.onPlay?.(played);p.onEnded?.(stopVictory);}
    else{p.addEventListener('error',failed);p.addEventListener('playing',played);p.addEventListener('ended',stopVictory);}
    p.src=resolve('level-complete.mp3');return p;
  }
  function celebrate(detail){
    if(!allowed()||active)return false;
    active=true;const token=++revision;music.setDucked(true);
    sound.play('launch',detail);
    // Bound loading failures as well as playback; navigation must never hang.
    timer=setTimer(()=>{if(token===revision)stopVictory();},3200);timer?.unref?.();
    try{
      const p=ensure();if(p.seek)p.seek(0);else p.currentTime=0;
      p.play()?.then?.(()=>{if(!active||!allowed())p.pause();},()=>{if(token===revision)failed();});
    }catch{failed();}
    return true;
  }
  let preferences;
  function applyPreferences(){
    const quiet=silentHome&&scene==='home';
    enabled=!!preferences.sound&&!quiet;music.setEnabled(preferences.music&&!quiet);sound.setEnabled(enabled);
    if(!enabled)stopVictory();
  }
  return {
    play(kind,detail){return kind==='full'||kind==='win'?celebrate(detail):sound.play(kind,detail);},
    setPreferences(save){preferences=save;applyPreferences();},
    setScene(value){
      // Let the short reward tail finish over its destination; never delay navigation.
      if(active&&value!==scene&&!['launch','chapter','reward','postcard'].includes(value))stopVictory();
      const changed=value!==scene;scene=value;music.setScene(value);
      if(changed&&silentHome&&preferences)applyPreferences();
      // Fetch the small jingle during play, before the final piece lands.
      if(value==='play'&&allowed()){sound.prewarmLaunch();if(!player)try{ensure();}catch{failed();}}
    },
    activate(){music.activate();sound.activate();},
    setHidden(value){hidden=!!value;music.setHidden(value);sound.setHidden(value);if(hidden)stopVictory();},
    setInterrupted(value){interrupted=!!value;music.setInterrupted(value);sound.setInterrupted(value);if(interrupted)stopVictory();},
    destroy(){
      destroyed=true;stopVictory();music.destroy();sound.destroy();
      if(player){
        if(player.offError){player.offError(failed);player.offPlay?.(played);player.offEnded?.(stopVictory);}
        else{player.removeEventListener?.('error',failed);player.removeEventListener?.('playing',played);player.removeEventListener?.('ended',stopVictory);}
        try{player.destroy?.();if(!player.destroy){player.removeAttribute?.('src');player.load?.();}}catch{}player=null;
      }
    },
  };
}

module.exports={createGameAudio};
