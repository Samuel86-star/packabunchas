import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../../../demo/production-campaign.js';
import {newAttempt} from '../../../demo/core.js';
import {freshSave} from '../../../demo/storage.js';
import {createLegacyFixture,click,touchPoint,SAVE_KEY} from './runtime-harness.mjs';

legacyTest('native waiting crew keep their local key through four rotations on all 60 levels and small screens',()=>{
 for(const [width,height]of [[320,480],[320,568],[375,667],[390,844]])for(const level of catalog.levels){
  const save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;save.reducedMotion=true;for(let id=1;id<level.id;id++)save.cleared[id]=true;
  const {h,game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]]),windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{top:20,bottom:height,left:0,right:width}},menuButton:{top:24,bottom:56}});
  try{
   click(h,game,'home-continue');
   for(const p of game.getState().pieces.filter(p=>!p.placed&&!p.locked&&!p.heavy)){
    const [x,y]=p.cells[0],at={x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u};touchPoint(h,game,'TouchStart',at);touchPoint(h,game,'TouchEnd',at);h.flushFrame();
    const key=game.getState().buttons.find(b=>b.id==='rotate-nearby');assert(key,`L${level.id} ${p.id} select`);
    for(let n=1;n<=4;n++){
     click(h,game,'rotate-nearby');const s=game.getState(),q=s.pieces.find(q=>q.id===p.id);
     assert.equal(s.selected,p.id);assert.equal(q.rotation,(p.rotation+n)%4);assert.deepEqual(s.buttons.find(b=>b.id==='rotate-nearby'),key);assert.equal(q.tray.u,p.tray.u);
     const [cx,cy]=[...q.cells].sort((a,b)=>b[1]-a[1])[0],body={x:q.view.x+(cx+.5)*q.view.u,y:q.view.y+(cy+.95)*q.view.u};
     touchPoint(h,game,'TouchStart',body);touchPoint(h,game,'TouchEnd',body);h.flushFrame();assert.equal(game.getState().pieces.find(q=>q.id===p.id).rotation,q.rotation,'touch padding must yield to a crew tap');
    }
   }
  }finally{game.destroy();}
 }
});
