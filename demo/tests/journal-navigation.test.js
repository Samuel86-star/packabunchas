import test from 'node:test';
import assert from 'node:assert/strict';
import {journalNavigationLayout,journalNavigationSecondary} from '../journal-navigation.js';
for(const width of [320,390,430])for(const capsuleLeft of [140,180,width-96])for(const count of [2,3])test(`navigation clears system capsule at ${width}, left ${capsuleLeft}, ${count} controls`,()=>{
 const v={width,scale:width/390,insetTop:91,offsetY:91,offsetX:0,insetLeft:0,navigation:{top:47,center:67,right:capsuleLeft}};
 const g=journalNavigationLayout(v,count),x=g.x*v.scale,y=g.y*v.scale+v.offsetY,end=x+(count*g.d+(count-1)*g.gap)*v.scale;
 assert.equal(x,12);assert(y>=47);assert(end<=capsuleLeft-12||y>=91,'whole group clears the native capsule');
 assert(Math.abs(g.d*v.scale-44)<.001);assert(Math.abs(g.visualSize*v.scale-38)<.001);
 assert(g.contentTop*v.scale+v.offsetY>=y+44-.001,'content begins below all touch areas');
});
test('web navigation reserves its own row and scene exits have distinct meaning',()=>{
 const g=journalNavigationLayout({scale:1,width:390});assert.equal(g.contentTop,52);
 for(const mode of ['friends','album','postcard','chapter','result'])assert.equal(journalNavigationSecondary({mode}).action,'home');
 assert.deepEqual(journalNavigationSecondary({mode:'play'}),{id:'rules',label:'玩法说明',action:'rules',navIcon:'book'});
 assert.equal(journalNavigationSecondary({mode:'play',cabinMotion:{}}).action,'rules');
 assert.equal(journalNavigationSecondary({mode:'play',previewing:true}).action,'rules');
 assert.equal(journalNavigationSecondary({mode:'launch'}).action,'chapter');
 for(const mode of ['home','arrival','travel'])assert.equal(journalNavigationSecondary({mode}),null);
 assert.equal(journalNavigationSecondary({mode:'postcard',postcardCelebration:true}),null);
});

test('browser puzzles reserve the extra navigation row without shrinking cells below 20px',async()=>{
 const {linkedLayout}=await import('../linked-ui.js');
 const {PRODUCTION_CAMPAIGN:catalog}=await import('../production-campaign.js');
 const {newAttempt}=await import('../core.js');
 for(const [width,height] of [[320,480],[320,568],[390,844],[460,738]]){
  const scale=Math.min(width/390,height/520,1.4),v={width,height,scale,logicalHeight:height/scale,journal:true};
  for(const level of catalog.levels){
   const g=linkedLayout(level,newAttempt(level),v),head=journalNavigationLayout(v).contentTop*scale+(level.challenge&&height>=500?92:56);
   assert(g.board.u*scale>=20,`L${level.id}: readable board at ${width}×${height}`);
   assert((g.board.y-g.board.hullTop)*scale>=head+7.99,`L${level.id}: ship clears navigation and title`);
  }
 }
});
