// Generated from demo/art-assets.js by build.mjs. Do not edit.
// Production layers only. Concept sheets and baked UI never enter the game package.
const ART_ASSETS=[{id:'loading-plate',file:'loading-plate.png'},{id:'loading-button',file:'loading-button.png'}];

// Native Canvas images expose events, so delivery stays synchronous with onload.
// The phase-one Promise loader uses the same current-set ownership contract.
function loadGameArt({createImage,resolve,onAsset,onState,assets=ART_ASSETS,initialIds=assets.map(a=>a.id),prepare=(_spec,ready)=>ready(),releaseImage=image=>{image.close?.();image.src='';},setTimer=setTimeout,clearTimer=clearTimeout,timeoutMs=15000}){
  let destroyed=false,active=[];
  const entries=new Map(assets.map(spec=>[spec.id,{...spec,status:'unloaded',image:null,timer:null,token:0}]));
  function report(){if(!destroyed)onState?.(Object.fromEntries([...entries].map(([id,item])=>[id,item.status])));}
  function detach(item){clearTimer(item.timer);item.timer=null;if(item.image){item.image.onload=null;item.image.onerror=null;}}
  function release(item){
    item.token++;detach(item);const image=item.image;item.image=null;
    if(item.status==='ready')onAsset?.(item.id,null);
    item.status='unloaded';if(image)releaseImage(image);
  }
  function start(item){
    if(destroyed)return;
    item.status='loading';const token=++item.token;
    const current=()=>!destroyed&&item.token===token&&item.status==='loading';
    const finish=ready=>{
      if(!current())return;
      detach(item);item.status=ready?'ready':'failed';
      if(ready)onAsset?.(item.id,item.image);
      else {const image=item.image;item.image=null;if(image)releaseImage(image);}
      report();
    };
    item.timer=setTimer(()=>finish(false),timeoutMs);item.timer?.unref?.();
    try{prepare(item,()=>{
      if(!current())return;
      try{
        const image=createImage();item.image=image;
        image.onload=()=>{
          if(!current())return;
          if(typeof image.decode==='function')Promise.resolve().then(()=>image.decode()).then(()=>finish(true),()=>finish(false));
          else finish(true);
        };
        image.onerror=()=>finish(false);image.src=resolve(item.file,item.id);
      }catch{finish(false);}
    },()=>finish(false));}catch{finish(false);}
  }
  function enter(ids){
    if(destroyed)return;
    const next=[...new Set(ids)];if(next.some(id=>!entries.has(id)))throw Error('Unknown art resource');
    if(next.length===active.length&&next.every((id,i)=>id===active[i]))return;
    active=next;
    for(const [id,item]of entries)if(!active.includes(id)&&item.status!=='unloaded')release(item);
    for(const id of active){const item=entries.get(id);if(item.status==='unloaded')start(item);}
    report();
  }
  enter(initialIds);
  return {
    enter,
    retry(){for(const id of active){const item=entries.get(id);if(item.status==='failed')start(item);}report();},
    destroy(){if(destroyed)return;for(const item of entries.values())release(item);destroyed=true;active=[];},
  };
}

module.exports={ART_ASSETS,loadGameArt};
