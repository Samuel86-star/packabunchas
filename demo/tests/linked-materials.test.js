import test from 'node:test';
import assert from 'node:assert/strict';
import {paintLinkedHull,loadLinkedMaterials,buttonMaterial,glassMaterial,panelMaterial,navigationMaterial,hullShellFor} from '../linked-materials.js';
import {linkedLayout,linkedUI} from '../linked-ui.js';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {newAttempt} from '../core.js';

// Each shell has its own source canvas, so the fake reports the real size.
const shellFake=()=>({set src(value){
 if(!value)return;
 const name=/(hull-wide-short|hull-wide)\.png/.exec(value);
 const size=name&&name[1]==='hull-wide-short'?[1284,1225]:[1341,1173];
 this.width=size[0];this.height=size[1];this.onload?.();}});

// Source points that must keep a uniform scale: the dome, the star badges on
// the side fins, the ramp and the two engine housings.
const PROBES={
 'hull-wide':[[670,200],[90,640],[1250,640],[670,950],[310,950],[1020,950]],
 'hull-wide-short':[[640,200],[90,790],[1190,790],[640,1000],[300,1000],[980,1000]]};

test('ship emblems, engines and ramp retain their proportions on every campaign hull and screen',()=>{
 loadLinkedMaterials(()=>{},shellFake);
 for(const [width,height]of [[320,480],[375,548],[390,844],[430,932]])for(const level of LINKED_CAMPAIGN_LEVELS){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const {board:b,trayBounds:tray}=linkedLayout(level,newAttempt(level),v),draws=[];
  paintLinkedHull({drawImage:(_, ...a)=>draws.push(a)},{width:1254,height:1254},b);
  for(const [x,y]of PROBES[hullShellFor(b)]){
   const d=draws.find(([sx,sy,sw,sh])=>x>=sx&&x<sx+sw&&y>=sy&&y<sy+sh);assert(d);
   assert(Math.abs(d[6]/d[2]-d[7]/d[3])<1e-9,'decorated part must have uniform scale');
  }
  for(const [,,sw,sh,x,y,w,h]of draws){
   assert(sw>0&&sh>0&&w>0&&h>0);assert(x>=0&&x+w<=390);
   assert(y*v.scale>=61.99,'hull clears navigation after the hint moves below the ship');
   assert(y+h<=tray.y-(height<500?28:32)/v.scale+1e-9,'ramp leaves the reserved instruction lane');
   assert(x+w<=b.x+1e-9||x>=b.x+b.w-1e-9||y+h<=b.y+1e-9||y>=b.y+b.h-1e-9,'art never covers draggable cells');
  }
 }
});

test('journey fly-by renders a complete hull when only its cargo aperture is supplied',()=>{
 const loader=loadLinkedMaterials(()=>{},()=>({width:1341,height:1173,set src(value){this.onload?.();}}));
 const draws=[],b={x:127,y:68,w:136,h:128};
 assert(paintLinkedHull({drawImage:(_, ...a)=>draws.push(a)},null,b));
 assert(draws.length>10,'both shoulders, crown, ramp and side rails remain visible');
 for(const draw of draws){assert(draw.every(Number.isFinite),'missing layout scales must never produce NaN');assert(draw[6]>0&&draw[7]>0);}
 assert(draws.some(d=>d[5]<b.y)&&draws.some(d=>d[5]>=b.y+b.h),'crown and ramp surround the aperture');
 loader.destroy();
});

test('shared enamel and glass retain positive corners on compact buttons and tall dialogs',()=>{
 loadLinkedMaterials(()=>{},()=>({width:1536,height:1024,set src(value){this.onload?.();}}));
 for(const paint of [buttonMaterial,glassMaterial,panelMaterial,navigationMaterial])for(const [w,h]of [[30,26],[44,44],[102,44],[300,60],[340,400],[167,100]]){
  const draws=[],c=new Proxy({drawImage:(_, ...a)=>draws.push(a)},{get:(o,k)=>o[k]??(()=>{})});
  assert(paint(c,0,0,w,h));
  for(const d of draws){assert(d.every(Number.isFinite));assert(d[2]>0&&d[3]>0&&d[6]>0&&d[7]>0);assert(d[4]>=0&&d[5]>=0&&d[4]+d[6]<=w+.001&&d[5]+d[7]<=h+.001);}
 }
});
