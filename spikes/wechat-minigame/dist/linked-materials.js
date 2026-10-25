// Generated from demo/linked-materials.js by build.mjs. Do not edit.
// Browser originals and optimized native textures share measured source coordinates.
const {loadCrewSample,crewSampleReady}=require('./crew-l-sample.js');
const {loadFamilyMaterials,familyMaterialsReady}=require('./crew-family-materials.js');
const {roundedRectPath}=require('./canvas-path.js');
const materials={};
function loadLinkedMaterials(redraw,createImage=()=>new Image(),resolve=file=>file){
 const crew=loadCrewSample(redraw,createImage,resolve),family=loadFamilyMaterials(redraw,createImage,resolve),owned=[];
 for(const id of ['boarding-console','hull-wide','navigation-controls']){
  if(materials[id])continue;
  const image=createImage();owned.push([id,image]);
  image.onload=()=>{materials[id]=image;redraw();};
  image.onerror=()=>console.warn(`联动界面素材 ${id} 加载失败，使用备用绘制`);
  image.src=resolve(`./assets/linked-materials/${id}.png`);
 }
 return {destroy(){crew.destroy();family.destroy();for(const [id,image]of owned){image.onload=null;image.onerror=null;if(materials[id]===image)delete materials[id];}}};
}
function materialsReady(){return crewSampleReady()&&familyMaterialsReady()&&['boarding-console','hull-wide','navigation-controls'].every(id=>!!materials[id]);}
// Stretch only quiet centre strips, keeping the sculpted borders at a fixed size.
function sliceImage(c,image,sx,sy,dx,dy,omitCentre=false,sourceSize=[1536,1024]){
 const kx=image.width?image.width/sourceSize[0]:1,ky=image.height?image.height/sourceSize[1]:1;
 for(let row=0;row<sy.length-1;row++)for(let col=0;col<sx.length-1;col++){
  if(omitCentre&&row>0&&row<sy.length-2&&col>0&&col<sx.length-2)continue;
  c.drawImage(image,sx[col]*kx,sy[row]*ky,(sx[col+1]-sx[col])*kx,(sy[row+1]-sy[row])*ky,dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
 }
}
// Separate stretch zones keep the glass, nameplates, tray and console joined.
// The material contains no text or crew: live UI and input share the old geometry.
function machineMaterial(c,g,s){
 const image=materials['boarding-console'];if(!image)return false;
 const b=g.trayBounds,{toolsY:y,buttonH:h,machineTop:top}=g.ui,x=b.x,w=b.w;
 const kx=image.width?image.width/1536:1,ky=image.height?image.height/1024:1;
 const draw=(sx,sy,sw,sh,...target)=>c.drawImage(image,sx*kx,sy*ky,sw*kx,sh*ky,...target);
 sliceImage(c,image,[30,300,1230,1506],[30,85,215,245],
  [x,x+25/s,x+w-25/s,x+w],[top,top+6/s,top+30/s,b.y+8/s]);
 const sx=[30,200,490,1020,1340,1506],dx=[x,x+24/s,x+106/s,x+w-124/s,x+w-24/s,x+w];
 sliceImage(c,image,sx,[245,338],dx,[b.y+8/s,b.y+34/s]);
 sliceImage(c,image,[30,200,1340,1506],[338,410,610,650,690],
  [x,x+24/s,x+w-24/s,x+w],[b.y+34/s,b.y+45/s,y-22/s,y-10/s,y-5/s]);
 // Build the empty lower ledge from its sidewalls and quiet gaps between keys.
 // Key faces are drawn independently below so a pressed key can travel.
 draw(30,690,115,210,x,y-5/s,14/s,h+7/s);
 draw(1395,690,111,210,x+w-14/s,y-5/s,14/s,h+7/s);
 draw(548,710,20,170,x+14/s,y-5/s,w-28/s,h+7/s);
 sliceImage(c,image,[30,200,400,1130,1340,1506],[900,990],
  [x,x+24/s,x+64/s,x+w-64/s,x+w-24/s,x+w],[y+h+2/s,y+h+7/s]);
 return true;
}
function buttonMaterial(c,x,y,w,h){
 const image=materials['boarding-console'];if(!image)return false;
 const edge=Math.min(12*h/44,w/4,16),top=Math.min(11*h/44,h/3,14),bottom=Math.min(13*h/44,h/3,16);
 c.save();
 c.beginPath();roundedRectPath(c,x,y,w,h,Math.min(16,h*.28,w*.25));c.clip();
 sliceImage(c,image,[570,620,920,974],[696,744,826,884],
  [x,x+edge,x+w-edge,x+w],[y,y+top,y+h-bottom,y+h]);
 c.restore();return true;
}

// Reuse the approved console's enamel and recessed glass for navigation and
// dialogs. Only the undecorated centre stretches; corner highlights stay small.
function glassMaterial(c,x,y,w,h){
 const image=materials['boarding-console'];if(!image)return false;
 const edge=Math.min(13,w/4,h/3);
 c.save();c.beginPath();roundedRectPath(c,x,y,w,h,Math.min(12,h*.3,w*.25));c.clip();
 sliceImage(c,image,[326,375,1150,1206],[99,118,185,209],
  [x,x+edge,x+w-edge,x+w],[y,y+edge,y+h-edge,y+h]);
 c.restore();
 return true;
}
function panelMaterial(c,x,y,w,h){
 if(!buttonMaterial(c,x,y,w,h))return false;
 const rim=Math.min(8,h/8,w/8);
 glassMaterial(c,x+rim,y+rim,w-rim*2,h-rim*2);return true;
}

function paintLinkedHull(c,_original,b){
 const image=materials['hull-wide'];if(!image)return false;
 // Journey fly-bys supply an aperture without the gameplay layout metadata.
 // Derive the same proportionate frame instead of emitting NaN draw targets.
 const k=b.hullScale??Math.min(b.w/820,b.h/312),q=b.hullCrownScale??k,center=b.x+b.w/2;
 // Each ornament is an intact, uniformly scaled section. Only the narrow
 // shoulder joins and plain vertical rails expand around the live aperture.
 sliceImage(c,image,[0,400,430,910,940,1341],[60,431],
  [b.x-252*q,b.x+148*q,center-240*q,center+240*q,b.x+b.w-148*q,b.x+b.w+253*q],[b.y-371*q,b.y],false,[1341,1173]);
 sliceImage(c,image,[0,430,450,890,910,1341],[743,1075],
  [b.x-252*k,b.x+178*k,center-220*k,center+220*k,b.x+b.w-178*k,b.x+b.w+253*k],[b.y+b.h,b.y+b.h+332*k],false,[1341,1173]);
 for(const right of [false,true]){
  const x=right?1088:0,w=right?253:252,dx=right?b.x+b.w:b.x-w*k;
  sliceImage(c,image,[x,x+w],[431,550,743],[dx,dx+w*k],[b.y,b.y+b.h-193*k,b.y+b.h],false,[1341,1173]);
 }
 return true;
}

// Purpose-authored navigation faces. Keep the endcaps proportional and stretch
// only the quiet centre. Canvas silhouette clipping excludes the atlas backdrop.
function navigationMaterial(c,x,y,w,h,{tone='ivory',round=false}={}){
 const image=materials['navigation-controls'];if(!image)return false;
 c.save();c.beginPath();
 if(round)c.arc(x+w/2,y+h/2,Math.min(w,h)/2,0,Math.PI*2);
 else roundedRectPath(c,x,y,w,h,h/2);
 c.clip();
 const kx=image.width/1536,ky=image.height/1024;
 if(round)c.drawImage(image,610*kx,650*ky,315*kx,314*ky,x,y,w,h);
 else{
  const sy=tone==='teal'?379:67,sh=248,edge=Math.min(h*.57,w/3);
  sliceImage(c,image,[58,200,1340,1482],[sy,sy+sh],[x,x+edge,x+w-edge,x+w],[y,y+h]);
 }
 c.restore();return true;
}

module.exports={loadLinkedMaterials,materialsReady,sliceImage,machineMaterial,buttonMaterial,glassMaterial,panelMaterial,paintLinkedHull,navigationMaterial};
