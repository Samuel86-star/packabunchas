// Generated from demo/linked-materials.js by build.mjs. Do not edit.
const {loadGameArt}=require('./art-assets.js');
// Browser originals and optimized native textures share measured source coordinates.
const {loadCrewSample,crewSampleReady}=require('./crew-l-sample.js');
const {loadFamilyMaterials,familyMaterialsReady}=require('./crew-family-materials.js');
const {roundedRectPath}=require('./canvas-path.js');
const materials={};
// Production journal pages retain only the material they actually draw.
function setLinkedMaterial(id,image){if(image)materials[id]=image;else delete materials[id];}
function loadLinkedMaterials(redraw,createImage=()=>new Image(),resolve=file=>file){
 const crew=loadCrewSample(redraw,createImage,resolve),family=loadFamilyMaterials(redraw,createImage,resolve);
 const owned=[];
 const loader=loadGameArt({createImage,resolve,assets:['boarding-console','hull-wide','hull-wide-short','navigation-controls'].map(id=>({id,file:`./assets/linked-materials/${id}.png`})),
  onAsset:(id,image)=>{materials[id]=image;owned.push([id,image]);},
  onState:state=>redraw({'boarding-console':state['boarding-console']})});
 return {retry:loader.retry,destroy(){loader.destroy();crew.destroy();family.destroy();for(const [id,image]of owned)if(materials[id]===image)delete materials[id];}};
}

function materialsReady(){return crewSampleReady()&&familyMaterialsReady()&&['boarding-console','hull-wide','navigation-controls'].every(id=>!!materials[id]);}
// Per-shell slice tables. The short shell serves wide 2:1 apertures; the long
// shell keeps the 4x3 proportion. Decoration slices are never stretched.
const HULL_SHELLS={
 'hull-wide':{size:[1341,1173],topX:[0,400,430,910,940,1341],topY:[60,431],
  bottomX:[0,430,450,890,910,1341],bottomY:[743,1075],
  railLeft:[0,252],railRight:[1088,1341],railY:[431,550,743],scaleW:820,scaleH:312},
 'hull-wide-short':{size:[1284,1225],topX:[0,372,402,882,912,1284],topY:[69,440],
  bottomX:[0,402,422,862,882,1284],bottomY:[876,1188],
  railLeft:[0,229],railRight:[1054,1284],railY:[440,740,876],scaleW:810,scaleH:437},
};
function selectHullShell(b){
 return b.w/b.h>1.6&&materials['hull-wide-short']?'hull-wide-short':'hull-wide';
}
// Which shell a board uses, so callers can read the matching slice table.
function hullShellFor(b){return selectHullShell(b);}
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
 const shell=selectHullShell(b),spec=HULL_SHELLS[shell],image=materials[shell];if(!image)return false;
 const k=b.hullScale??Math.min(b.w/spec.scaleW,b.h/spec.scaleH),q=b.hullCrownScale??k;
 const topH=spec.topY[1]-spec.topY[0],bottomH=spec.bottomY[1]-spec.bottomY[0];
 const railLower=spec.railY[2]-spec.railY[1];
 // Ornament columns keep the shared scale and the two quiet shoulders take up
 // the slack, so the shell always spans the board plus its rails. Deriving the
 // columns from the source keeps every ornament unstretched in either shell.
 const widths=sx=>sx.slice(1).map((x,i)=>x-sx[i]);
 const railL=spec.railLeft[1]-spec.railLeft[0],railR=spec.railRight[1]-spec.railRight[0];
 const destX=(w,scale)=>{
  const ornament=(w[0]+w[2]+w[4])*scale,slack=b.w+(railL+railR)*scale-ornament;
  const left=slack*w[1]/(w[1]+w[3]),right=slack-left,d=[b.x-railL*scale];
  d.push(d[0]+w[0]*scale);
  d.push(d[1]+left);
  d.push(d[2]+w[2]*scale);
  d.push(d[3]+right);
  d.push(d[4]+w[4]*scale);
  return d;
 };
 sliceImage(c,image,spec.topX,spec.topY,destX(widths(spec.topX),q),[b.y-topH*q,b.y],false,spec.size);
 sliceImage(c,image,spec.bottomX,spec.bottomY,destX(widths(spec.bottomX),k),[b.y+b.h,b.y+b.h+bottomH*k],false,spec.size);
 for(const right of [false,true]){
  const x=right?spec.railRight[0]:spec.railLeft[0],w=right?spec.railRight[1]-spec.railRight[0]:spec.railLeft[1]-spec.railLeft[0],dx=right?b.x+b.w:b.x-w*k;
  sliceImage(c,image,[x,x+w],spec.railY,[dx,dx+w*k],[b.y,b.y+b.h-railLower*k,b.y+b.h],false,spec.size);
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

module.exports={setLinkedMaterial,loadLinkedMaterials,materialsReady,hullShellFor,sliceImage,machineMaterial,buttonMaterial,glassMaterial,panelMaterial,paintLinkedHull,navigationMaterial};
