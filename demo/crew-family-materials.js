import {CREW_FAMILY} from './crew-family-data.js';
import {paintCrewSurface} from './crew-surface.js';

const key=cells=>cells.map(p=>p.join(',')).sort().join(';');
const entries=CREW_FAMILY.map(spec=>({spec,keys:spec.poses.map(key),status:'idle',image:null}));
export function familyMaterialStatus(){return entries.map(e=>e.status);}
export function familyMaterialsReady(){return entries.every(e=>e.status==='ready');}
export function familyPose(piece,cells){
 const entry=entries.find(e=>e.spec.color[0]===piece.color?.[0]);
 if(!entry)return null;
 const pose=entry.keys.indexOf(key(cells));return pose<0?null:{id:entry.spec.id,pose};
}
export function loadFamilyMaterials(redraw,createImage=()=>new Image(),resolve=file=>new URL(file,import.meta.url).href){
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
export function paintFamilyMaterial(c,piece,cells,shape,u,options){
 const match=familyPose(piece,cells);if(!match)return false;
 const entry=entries.find(e=>e.spec.id===match.id);if(entry.status!=='ready')return false;
 return paintCrewSurface(c,entry.image,entry.spec.crops[match.pose],piece,cells,shape,u,options,entry.spec.grids[match.pose],[entry.spec.width,entry.spec.height]);
}
