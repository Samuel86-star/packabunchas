// Generated from demo/music.js by build.mjs. Do not edit.
// One streamed loop per session. Rendering and scene changes never restart it.
function createMusic({createAudio,src,volume=.28,onError=()=>{}}){
  let player=null,enabled=false,activated=false,hidden=false,interrupted=false,destroyed=false,requested=false,revision=0,reported=false;
  const wanted=()=>enabled&&activated&&!hidden&&!interrupted&&!destroyed;
  function report(){if(!reported&&!destroyed){reported=true;onError();}}
  function pause(){try{player?.pause();}catch{/* Audio must not block gameplay. */}}
  function failed(){requested=false;report();}
  function played(){if(!wanted())pause();}
  function sync(){
    if(!wanted()){requested=false;revision++;pause();return;}
    if(requested)return;
    const token=++revision;
    try{
      if(!player){
        player=createAudio();player.loop=true;player.autoplay=false;player.volume=volume;
        if(player.onError){player.onError(failed);player.onPlay?.(played);}
        else{player.addEventListener('error',failed);player.addEventListener('playing',played);}
        player.src=src;
      }
      requested=true;
      const result=player.play();
      result?.then?.(()=>{if(!wanted())pause();},()=>{if(token===revision&&!destroyed){requested=false;report();}});
    }catch{requested=false;report();}
  }
  return {
    activate(){activated=true;sync();},
    setEnabled(value){enabled=!!value;sync();},
    setHidden(value){hidden=!!value;sync();},
    setInterrupted(value){interrupted=!!value;sync();},
    destroy(){
      destroyed=true;sync();
      if(player){
        if(player.offError){player.offError(failed);player.offPlay?.(played);}
        else{player.removeEventListener?.('error',failed);player.removeEventListener?.('playing',played);}
        try{player.destroy?.();}catch{/* Already disposed by host. */}
      }
      player=null;
    },
  };
}

module.exports={createMusic};
