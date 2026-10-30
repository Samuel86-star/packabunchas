// Generated from demo/art-assets.js by build.mjs. Do not edit.
// Production layers only. Concept sheets and baked UI never enter the game package.
const ART_ASSETS=[{id:'loading-plate',file:'loading-plate.png'},{id:'loading-button',file:'loading-button.png'}];

function loadGameArt({createImage,resolve,onAsset,onState,assets=ART_ASSETS,setTimer=setTimeout,clearTimer=clearTimeout,timeoutMs=15000}){
  let destroyed=false;
  const entries=new Map(assets.map(spec=>[spec.id,{...spec,status:'pending',image:null,timer:null}]));
  function report(){if(!destroyed)onState?.(Object.fromEntries([...entries].map(([id,item])=>[id,item.status])));}
  function detach(item){clearTimer(item.timer);item.timer=null;if(item.image){item.image.onload=null;item.image.onerror=null;}}
  function start(item){
    if(destroyed)return;
    item.status='loading';
    try{
      const image=createImage();item.image=image;
      const finish=ready=>{if(destroyed||item.image!==image||item.status!=='loading')return;detach(item);item.status=ready?'ready':'failed';if(ready)onAsset(item.id,image);else item.image=null;report();};
      image.onload=()=>finish(true);image.onerror=()=>finish(false);
      item.timer=setTimer(()=>finish(false),timeoutMs);item.timer?.unref?.();
      image.src=resolve(item.file);
    }catch{detach(item);item.status='failed';item.image=null;}
  }
  for(const item of entries.values())start(item);
  report();
  return {
    retry(){for(const item of entries.values())if(item.status==='failed')start(item);report();},
    destroy(){destroyed=true;for(const item of entries.values()){detach(item);item.image=null;}},
  };
}

module.exports={ART_ASSETS,loadGameArt};
