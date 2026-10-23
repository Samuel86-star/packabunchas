// Prototype-only textures; never included in the submitted 30-level package.
import {loadCrewSample,crewSampleReady} from './crew-l-sample.js';
import {loadFamilyMaterials,familyMaterialsReady} from './crew-family-materials.js';
const materials={};
export function loadLinkedMaterials(redraw,createImage=()=>new Image()){
 loadCrewSample(redraw,createImage);
 loadFamilyMaterials(redraw,createImage);
 for(const id of ['deck','console-key','hull-wide']){
  if(materials[id])continue;
  const image=createImage();
  image.onload=()=>{materials[id]=image;redraw();};
  image.onerror=()=>console.warn(`联动界面素材 ${id} 加载失败，使用备用绘制`);
  image.src=new URL(`./assets/linked-materials/${id}.png`,import.meta.url).href;
 }
}
export function materialsReady(){return crewSampleReady()&&familyMaterialsReady()&&['deck','console-key','hull-wide'].every(id=>!!materials[id]);}
// Stretch only quiet centre strips, keeping the sculpted borders at a fixed size.
export function sliceImage(c,image,sx,sy,dx,dy,omitCentre=false){
 for(let row=0;row<sy.length-1;row++)for(let col=0;col<sx.length-1;col++){
  if(omitCentre&&row>0&&row<sy.length-2&&col>0&&col<sx.length-2)continue;
  c.drawImage(image,sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
 }
}
export function deckMaterial(c,b,s){
 const image=materials.deck;if(!image)return false;
 sliceImage(c,image,[0,280,1780,2060],[20,150,600,750],
  [b.x,b.x+24/s,b.x+b.w-24/s,b.x+b.w],[b.y,b.y+17/s,b.y+b.h-17/s,b.y+b.h]);
 return true;
}
export function buttonMaterial(c,x,y,w,h){
 const image=materials['console-key'];if(!image)return false;
 c.save();
 sliceImage(c,image,[40,300,1800,2060],[90,260,490,651],
  [x,x+15*h/44,x+w-15*h/44,x+w],[y,y+13*h/44,y+h-13*h/44,y+h]);
 c.restore();return true;
}

export function paintLinkedHull(c,_original,b){
 const image=materials['hull-wide'];if(!image)return false;
 const k=b.hullScale,q=b.hullCrownScale,center=b.x+b.w/2;
 // Each ornament is an intact, uniformly scaled section. Only the narrow
 // shoulder joins and plain vertical rails expand around the live aperture.
 sliceImage(c,image,[0,400,430,910,940,1341],[60,431],
  [b.x-252*q,b.x+148*q,center-240*q,center+240*q,b.x+b.w-148*q,b.x+b.w+253*q],[b.y-371*q,b.y]);
 sliceImage(c,image,[0,430,450,890,910,1341],[743,1075],
  [b.x-252*k,b.x+178*k,center-220*k,center+220*k,b.x+b.w-178*k,b.x+b.w+253*k],[b.y+b.h,b.y+b.h+332*k]);
 for(const right of [false,true]){
  const x=right?1088:0,w=right?253:252,dx=right?b.x+b.w:b.x-w*k;
  sliceImage(c,image,[x,x+w],[431,550,743],[dx,dx+w*k],[b.y,b.y+b.h-193*k,b.y+b.h]);
 }
 return true;
}
