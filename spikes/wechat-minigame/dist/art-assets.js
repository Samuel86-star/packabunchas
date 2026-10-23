// Generated from demo/art-assets.js by build.mjs. Do not edit.
// Production layers only. Concept sheets and baked UI never enter the game package.
const ART_ASSETS=[
  {id:'space',file:'space.png'},
  {id:'logo',file:'logo.png'},
  {id:'ship',file:'ship.png'},
  {id:'hull',file:'hull.png'},
  {id:'route',file:'route.png'},
  {id:'crew',file:'crew.png'},
  {id:'album',file:'album.png'},
  {id:'island',file:'island.png'},
  {id:'cabin',file:'cabin.png'},
  {id:'postcard-desk',file:'postcard-desk.png'},
  {id:'postcard-mint',file:'postcard-mint.png'},
  {id:'postcard-echo',file:'postcard-echo.png'},
  {id:'postcard-ring',file:'postcard-ring.png'},
  {id:'postcard-title',file:'postcard-title.png'},
  {id:'postcard-caption',file:'postcard-caption.png'},
];

function loadGameArt({createImage,resolve,onAsset,onState,assets=ART_ASSETS}){
  let destroyed=false;
  const entries=new Map(assets.map(spec=>[spec.id,{...spec,status:'pending',image:null}]));
  function report(){onState?.(Object.fromEntries([...entries].map(([id,item])=>[id,item.status])));}
  function start(item){
    if(destroyed)return;
    item.status='loading';
    try{
      const image=createImage();item.image=image;
      image.onload=()=>{if(destroyed||item.image!==image)return;item.status='ready';image.onload=null;image.onerror=null;onAsset(item.id,image);report();};
      image.onerror=()=>{if(destroyed||item.image!==image)return;item.status='failed';image.onload=null;image.onerror=null;item.image=null;report();};
      image.src=resolve(item.file);
    }catch{item.status='failed';item.image=null;}
  }
  for(const item of entries.values())start(item);
  report();
  return {
    retry(){for(const item of entries.values())if(item.status==='failed')start(item);report();},
    destroy(){destroyed=true;for(const item of entries.values())if(item.image){item.image.onload=null;item.image.onerror=null;item.image=null;}},
  };
}

module.exports={ART_ASSETS,loadGameArt};
