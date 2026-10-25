// Generated from demo/crew-family-materials.js by build.mjs. Do not edit.
const {CREW_FAMILY}=require('./crew-family-data.js');
const {paintCrewSurface}=require('./crew-surface.js');

const key=cells=>cells.map(p=>p.join(',')).sort().join(';');
const entries=CREW_FAMILY.map(spec=>({spec,keys:spec.poses.map(key),status:'idle',image:null}));
const aliases=new Map([
 ['#b2f0ca','A'],['#ffe4a0','B'],['#e3d3ff','C'],['#ffb6a5','D'],
 ...CREW_FAMILY.map(spec=>[spec.color[0],spec.id]),
]);
function familyMaterialStatus(){return entries.map(e=>e.status);}
function familyMaterialsReady(){return entries.every(e=>e.status==='ready');}
function familyMaterialRoute(piece,cells){
 const id=aliases.get(piece.color?.[0]),entry=entries.find(e=>e.spec.id===id);
 if(!entry)return null;
 const pose=entry.keys.indexOf(key(cells)),exactColor=entry.spec.color[0]===piece.color[0];
 return {id,pose,kind:pose>=0&&exactColor?'image':'soft'};
}
function familyPose(piece,cells){
 const route=familyMaterialRoute(piece,cells);
 return route?.kind==='image'?{id:route.id,pose:route.pose}:null;
}
function loadFamilyMaterials(redraw,createImage=()=>new Image(),resolve=file=>file){
 const owned=[];
 for(const entry of entries){
  if(entry.status==='ready'||entry.status==='loading')continue;
  entry.status='loading';
  try{
   const image=createImage();entry.image=image;owned.push([entry,image]);
   image.onload=()=>{entry.image=image;entry.status='ready';redraw();};
   image.onerror=()=>{entry.status='failed';console.warn(`伙伴${entry.spec.id}材质加载失败，使用原绘制`);redraw();};
   image.src=resolve(`./assets/crew-family/${entry.spec.id}.png`);
  }catch{entry.status='failed';redraw();}
 }
 return {destroy(){for(const [entry,image]of owned){image.onload=null;image.onerror=null;if(entry.image===image){entry.image=null;entry.status='idle';}}}};
}
function paintFamilyMaterial(c,piece,cells,shape,u,options){
 const route=familyMaterialRoute(piece,cells);if(!route)return false;
 const entry=entries.find(e=>e.spec.id===route.id);
 if(route.kind==='soft')return paintCrewSurface(c,null,null,piece,cells,shape,u,options);
 if(entry.status!=='ready')return false;
 return paintCrewSurface(c,entry.image,entry.spec.crops[route.pose],piece,cells,shape,u,options,entry.spec.grids[route.pose],[entry.spec.width,entry.spec.height]);
}

module.exports={familyMaterialStatus,familyMaterialsReady,familyMaterialRoute,familyPose,loadFamilyMaterials,paintFamilyMaterial};
