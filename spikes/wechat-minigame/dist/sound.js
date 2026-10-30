// Generated from demo/sound.js by build.mjs. Do not edit.
// Original, deterministic material models. Cached PCM, no oscillators or beeps.
// duration, body frequency, damping time, contact transient strength
const MATERIALS={wood:[.20,185,.065,.26],paper:[.34,230,.10,.38],cloth:[.23,110,.075,.16],turn:[.24,165,.065,.08],snap:[.25,210,.085,.42],buckle:[.28,290,.09,.32],settle:[.52,145,.18,.22]};
const TYPES={ui:'wood',page:'paper',pick:'cloth',rotate:'turn',drop:'snap',board:'snap','crew-seat':'snap',reject:'wood',hint:'paper',cabin:'paper','cabin-seat':'buckle','cabin-hold':'buckle',full:'settle',win:'settle',launch:'launch'};
// Rounded engine breath with a rising acoustic body and sparse chime sparks.
function launchVoice(rate){
  const duration=2.9,data=new Float32Array(Math.ceil(rate*duration));
  let seed=317,air=0,cursor=0;
  return {data,fill(count){
  const end=Math.min(data.length,cursor+count);
  for(let i=cursor;i<end;i++){
    const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)|0;
    air+=.085*(seed/2147483648-air);
    const env=(1-Math.exp(-t/.12))*Math.sin(Math.PI*t/duration)**1.5;
    const phase=2*Math.PI*(92*t+17*t*t);
    let value=env*(air*.30+Math.sin(phase)*.13+Math.sin(phase*1.5)*.035);
    for(const [at,f] of [[.65,1174.66],[1.05,1479.98],[1.45,1760]]){
      const age=t-at;if(age>=0)value+=.035*Math.sin(2*Math.PI*f*age)*(1-Math.exp(-age/.005))*Math.exp(-age/.19);
    }
    data[i]=value*Math.min(1,(duration-t)/.1);
  }
  cursor=end;return cursor===data.length;
  }};
}
function materialSamples(kind,rate=22050){
  if(kind==='launch'){const voice=launchVoice(rate);voice.fill(Infinity);return voice.data;}
  const [duration,f,decay,impact]=MATERIALS[kind]??MATERIALS.wood,data=new Float32Array(Math.ceil(rate*duration));
  let seed=13691,soft=0,body=0,fast=0,mid=0;
  const fastRate=1-Math.exp(-2*Math.PI*2600/rate),midRate=1-Math.exp(-2*Math.PI*650/rate);
  for(let i=0;i<data.length;i++){
    const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)|0;
    const noise=seed/2147483648;soft+=.12*(noise-soft);body+=.035*(noise-body);
    fast+=fastRate*(noise-fast);mid+=midRate*(noise-mid);
    // Rotation is a soft fabric turn, with a slower onset than page contact.
    const attack=1-Math.exp(-t/(kind==='turn'?.012:.005));
    const release=Math.min(1,(duration-t)/.035);
    // Millisecond contact sound, softened at both ends; no discontinuous click.
    const contact=(fast-mid)*impact*(1-Math.exp(-t/(kind==='turn'?.006:.0015)))*Math.exp(-t/(kind==='paper'?.018:.010));
    const rustle=kind==='paper'?soft*(.45+.2*Math.sin(t*57)+.12*Math.sin(t*131)):body*.30;
    const bodyWeight=kind==='paper'?.48:kind==='cloth'?.65:kind==='turn'?.4:1;
    const tone=bodyWeight*(Math.sin(2*Math.PI*f*t)*.34*Math.exp(-t/decay)+Math.sin(2*Math.PI*f*1.52*t)*.11*Math.exp(-t/(decay*.48))+Math.sin(2*Math.PI*f*2.3*t)*.035*Math.exp(-t/(decay*.24)));
    data[i]=(contact+(rustle*Math.exp(-t/(decay*1.4))+tone)*attack)*release*.65;
  }
  return data;
}
function createSound({createContext,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,onError=()=>{}}){
  let audio=null,enabled=false,hidden=false,interrupted=false,destroyed=false,volume=.65,reported=false,last=-Infinity;
  const buffers=new Map(),slots=[],played=new Map();
  let warmJob=null,warmTimer=null,warmFailed=false;
  const wanted=()=>enabled&&!hidden&&!interrupted&&!destroyed;
  function report(){if(!reported){reported=true;onError();}}
  function release(slot){const source=slot.source;if(!source)return;slot.source=null;source.onended=null;try{source.stop();source.disconnect();}catch{}}
  function cancelWarm(){if(warmTimer!==null)clearTimer(warmTimer);warmTimer=null;warmJob=null;}
  function silence(){cancelWarm();for(const slot of slots)release(slot);last=-Infinity;played.clear();}
  function resume(){
    // Not gated on `audio.state`: not every host reports it. A context that is
    // already running ignores resume(), so calling it on every activation is
    // harmless and keeps the effects audible where `state` is missing.
    if(!wanted()||!audio)return;
    try{audio.resume?.()?.catch?.(report);}catch{report();}
  }
  function prepare(){
    if(audio)return;
    audio=createContext();
    for(let i=0;i<4;i++){
      const gain=audio.createGain();let pan=null;
      try{pan=audio.createStereoPanner?.();}catch{/* Mono is valid on hosts without stereo panning. */}
      if(pan){gain.connect(pan);pan.connect(audio.destination);}else gain.connect(audio.destination);
      slots.push({gain,pan,source:null,until:0});
    }
  }
  function bufferFrom(material,pcm){
    const buffer=audio.createBuffer(1,pcm.length,22050);buffer.getChannelData(0).set(pcm);buffers.set(material,buffer);return buffer;
  }
  function warmChunk(){
    warmTimer=null;if(!wanted()){cancelWarm();return;}
    try{
      // At most 2048 samples per task. Never synthesize a 2.9s engine buffer
      // in the final-drop handler or the launch/route render frame.
      if(warmJob.fill(2048)){bufferFrom('launch',warmJob.data);warmJob=null;}
      else{warmTimer=setTimer(warmChunk,8);warmTimer?.unref?.();}
    }catch{warmFailed=true;cancelWarm();report();}
  }
  return {
    prewarmLaunch(){
      if(!wanted()||warmFailed||buffers.has('launch')||warmJob)return;
      try{prepare();warmJob=launchVoice(22050);warmTimer=setTimer(warmChunk,8);warmTimer?.unref?.();}catch{warmFailed=true;cancelWarm();report();}
    },
    play(kind,detail={}){
      if(!wanted())return false;
      const material=TYPES[kind]??'wood',t=now(),cooldown=kind==='launch'?3000:kind==='full'||kind==='win'?700:material==='paper'?120:75;
      // A quick pick→snap is two meaningful contacts. Never let the pick's
      // global debounce swallow landing/completion; repeats still throttle.
      if((!['snap','settle','launch'].includes(material)&&t-last<35)||t-(played.get(material)??-Infinity)<cooldown)return false;
      try{
        prepare();const state=audio.state;
        // Some hosts omit state, including on the first lazily created context.
        if(state===undefined)resume();
        if(state==='suspended'||state==='interrupted'){resume();return false;}
        const slot=slots.find(s=>!s.source||s.until<=audio.currentTime)??(material==='launch'?slots.reduce((a,b)=>a.until<b.until?a:b):null);if(!slot)return false;
        release(slot);
        if(!buffers.has(material)){
          let pcm;
          if(material==='launch'&&warmJob){warmJob.fill(Infinity);pcm=warmJob.data;cancelWarm();}
          else pcm=materialSamples(material);
          bufferFrom(material,pcm);
        }
        const source=audio.createBufferSource();source.buffer=buffers.get(material);
        slot.gain.gain.setValueAtTime(volume*(material==='launch'?.65:material==='turn'?.5:material==='settle'?.85:.7),audio.currentTime);
        slot.pan?.pan.setValueAtTime(Math.max(-.45,Math.min(.45,Number.isFinite(detail.pan)?detail.pan:0)),audio.currentTime);
        source.connect(slot.gain);slot.source=source;slot.material=material;slot.until=audio.currentTime+source.buffer.duration;
        source.onended=()=>{source.disconnect();if(slot.source===source)slot.source=null;};source.start();
        last=t;played.set(material,t);return true;
      }catch{report();return false;}
    },
    stop(kind){for(const slot of slots)if(slot.material===(TYPES[kind]??kind))release(slot);},
    activate:resume,
    setEnabled(value){enabled=!!value;if(!enabled)silence();},
    setVolume(value){if(Number.isFinite(value))volume=Math.max(0,Math.min(1,value));},
    setHidden(value){hidden=!!value;if(hidden)silence();else resume();},
    setInterrupted(value){interrupted=!!value;if(interrupted)silence();else resume();},
    destroy(){destroyed=true;silence();for(const s of slots){s.gain.disconnect();s.pan?.disconnect();}buffers.clear();try{audio?.close()?.catch?.(()=>{});}catch{}audio=null;},
  };
}

module.exports={materialSamples,createSound};
