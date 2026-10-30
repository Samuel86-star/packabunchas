import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {linkedLayout} from '../linked-ui.js';
import {newAttempt,cabinsFor} from '../core.js';
import {nearbyRotation} from '../linked-dock.js';
import {cabinControlGeometry,clutchBrackets} from '../linked-clutch.js';
const viewport=(width,height)=>({scale:width/390,logicalHeight:height/(width/390),journal:true,offsetY:64,insetTop:64,navigation:{top:20,center:42,right:width-96}});

test('journal pockets and tools retain the approved standard and tall proportions',()=>{
 for(const [width,height,single,dual,button]of [[390,741,154,221,64],[430,807,186,247,72]]){
  for(const id of [4,23,48,52]){
   const l=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===id),v=viewport(width,height),g=linkedLayout(l,newAttempt(l),v),s=v.scale;
   assert(Math.abs(g.trayBounds.h*s-(l.cabin?dual:single))<.001);
   assert(Math.abs(g.ui.buttonH*s-button)<.001);
   assert(Math.abs((g.ui.toolsY-g.trayBounds.y-g.trayBounds.h)*s-14)<.001);
   assert(Math.abs((v.logicalHeight-g.ui.toolsY-g.ui.buttonH)*s-12)<.001);
   assert((g.board.y-g.board.hullTop)*s>=61.99,'crown clears navigation');
   assert((g.trayBounds.y-g.board.y-g.board.h-g.board.hullBottom)*s>=43.99,'ramp clears instruction lane');
  }
 }
});

test('all 60 journal levels reserve square rotation envelopes and usable local controls',()=>{
 for(const [width,height]of [[320,418],[320,480],[320,506],[375,605],[390,741],[430,807],[390,1000]])for(const l of PRODUCTION_CAMPAIGN.levels){
  const v=viewport(width,height),s=v.scale,a=newAttempt(l),initial=linkedLayout(l,a,v);
  const tag=`L${l.id} ${width}x${height}`;
  assert(initial.ui.buttonH*s>=43.99,tag+' tool touch size');
  assert(initial.board.u*s>=20,tag+' board readability');
  const headerBottom=l.challenge&&height>=500?92:56;
  assert((initial.board.y-initial.board.hullTop)*s>=headerBottom+7.99,tag+' ship crown clears the challenge/header lane');
  assert(initial.ui.toolsY+initial.ui.buttonH<=v.logicalHeight,tag+' footer');
  for(const [i]of cabinsFor(l).entries())if(l.cabin){
   const c=cabinControlGeometry(l,initial.board,s,i);
   assert(c.turnY*s>=59.99,tag+' turn clears header');
   assert(c.turnX>=0&&c.turnX+c.h<=390,tag+' turn fits width');
  }
  for(const p of initial.pieces.filter(p=>!p.locked))for(let r=0;r<4;r++){
   a.rotations[p.id]=r;const g=linkedLayout(l,a,v),current=g.pieces.find(q=>q.id===p.id),b=g.trayBounds;
   assert(current.tray.u*s>=17.999,tag+' waiting cells remain readable');
   assert.equal(current.tray.w,current.oriented.reduce((n,c)=>Math.max(n,c[0]+1),0)*current.tray.u);
   assert.equal(current.tray.h,current.oriented.reduce((n,c)=>Math.max(n,c[1]+1),0)*current.tray.u);
   for(const q of g.pieces.filter(q=>!q.locked))assert.deepEqual(q.slot,initial.pieces.find(t=>t.id===q.id).slot,tag+' stationary slots');
   assert(current.tray.x>=current.slot.x-1e-8&&current.tray.x+current.tray.w<=current.slot.x+current.slot.w+1e-8,tag+' horizontal envelope');
   assert(current.tray.y>=current.slot.y-1e-8&&current.tray.y+current.tray.h<=current.slot.y+current.slot.h+1e-8,tag+' vertical envelope');
   assert(current.tray.y>=b.y+32/s-1e-8,tag+' heading clearance');
   const key=nearbyRotation({level:l,a,geometry:g,mode:'play',selected:p.id},s);
   if(!key)continue;
   assert(key.cy-14/s>=current.slot.y+current.slot.h+7.99/s,tag+' local key clears rotating body');
   assert(key.y+key.h<g.ui.toolsY,tag+' local key clears tools');
   for(const other of g.pieces.filter(q=>!q.locked&&q.id!==p.id)){
    const dx=Math.max(key.x,other.slot.x)-Math.min(key.x+key.w,other.slot.x+other.slot.w),dy=Math.max(key.y,other.slot.y)-Math.min(key.y+key.h,other.slot.y+other.slot.h);
    assert(dx>=-1e-8||dy>=-1e-8,tag+' local key clears neighbour envelope');
   }
  }
 }
});

test('journal cabin brackets use viewport scale independently of the taller toolbar',()=>{
 const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===52),a=newAttempt(level),v=viewport(430,807);a.heldCabin=0;
 const geometry=linkedLayout(level,a,v),widths=[],context=new Proxy({},{get:()=>()=>{},set:(_,key,value)=>{if(key==='lineWidth')widths.push(value);return true;}});
 clutchBrackets(context,{level,a,geometry,mode:'play',time:0,save:{feedback:false}},geometry.board);
 assert.deepEqual(widths,[4/v.scale]);
});

test('pockets and tools are centered bounded cards, including dense waiting areas',()=>{
 for(const [width,height]of [[320,418],[320,506],[390,741],[430,807]])for(const l of PRODUCTION_CAMPAIGN.levels){
  const v=viewport(width,height),g=linkedLayout(l,newAttempt(l),v),s=v.scale;
  assert(g.trayBounds.w*s<=366.01,'pocket has a physical maximum width');
  assert(g.trayBounds.x*s>=13.99,'pocket never touches the viewport edge');
  assert(Math.abs(g.trayBounds.x+g.trayBounds.w/2-195)<.001,'pocket centers with the cabin');
  assert(g.ui.toolsW*s<=336.01&&g.ui.toolsW<g.trayBounds.w,'tools fit inside the pocket width');
  assert(Math.abs(g.ui.toolsX+g.ui.toolsW/2-195)<.001);
  assert(g.ui.toolGap*s>=9.99,'three actions retain distinct touch gaps');
 }
});
