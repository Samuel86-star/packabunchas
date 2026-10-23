import test from 'node:test';
import assert from 'node:assert/strict';
import {paintLinkedHull,loadLinkedMaterials} from '../linked-materials.js';
import {linkedLayout,linkedUI} from '../linked-ui.js';
import {LINKED_CAMPAIGN} from '../linked-campaign.js';
import {newAttempt} from '../core.js';

test('ship emblems, engines and ramp retain their proportions on every campaign hull and screen',()=>{
 loadLinkedMaterials(()=>{},()=>({width:1341,height:1173,set src(value){this.onload();}}));
 for(const [width,height]of [[320,480],[375,548],[390,844],[430,932]])for(const level of LINKED_CAMPAIGN.levels){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const {board:b,trayBounds:tray}=linkedLayout(level,newAttempt(level),v),draws=[];
  paintLinkedHull({drawImage:(_, ...a)=>draws.push(a)},{width:1254,height:1254},b);
  for(const [x,y]of [[670,200],[90,640],[1250,640],[670,950],[310,950],[1020,950]]){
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
