import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import {createLegacyFixture,click,harness,touchPoint} from './runtime-harness.mjs';
import {startDock} from '../dock-boot.js';

const devices=[
  [320,480,20,24,32,224,0], [320,568,20,24,32,224,0],
  [360,640,24,28,32,264,0], [375,667,20,26,32,279,0],
  [390,844,47,51,32,294,34], [320,480,20,24,32,154,0], [320,568,20,24,32,140,0],
];
function screen(game,b){const v=game.getViewport();return {x:v.offsetX+b.x*v.scale,y:v.offsetY+b.y*v.scale,w:b.w*v.scale,h:b.h*v.scale};}

test('the dock gear and its touch target follow the visible dock edge on resize',async()=>{
 const menuButton={left:224,right:312,top:24,bottom:56};
 const h=harness({windowInfo:{windowWidth:320,windowHeight:568,pixelRatio:2,safeArea:{top:20}},menuButton});
 h.enableAutomaticImages();
 const game=await startDock(h);
 try{
  for(const [width,height,left,right] of [[608,736,0,0],[320,568,0,0],[608,736,18,6],[390,844,0,0],[430,932,0,0]]){
   h.setWindowInfo({windowWidth:width,windowHeight:height,pixelRatio:2,safeArea:{top:20,left,right:width-right,bottom:height}});
   menuButton.left=width-96;menuButton.right=width-8;
   h.trigger('WindowResize');h.flushFrame();
   const {buttons}=game.getState();
   const target=screen(game,buttons.find(b=>b.id==='menu'));
   const gear=h.context.calls.findLast(([name,image])=>name==='drawImage'&&image.src==='outdoor-assets/settings.png');
   assert(gear,'settings sprite was drawn');
   const [x,y,w,heightDrawn]=gear.slice(2);
   assert(Math.abs(target.w-44)<.01&&Math.abs(target.h-44)<.01);
   assert(Math.abs(x+w/2-(target.x+22))<.01,`${width}×${height}: paint and hit share the horizontal centre`);
   assert.equal(y+heightDrawn/2,(menuButton.top+menuButton.bottom)/2);
   assert(target.y>=20&&target.x+target.w+12<=menuButton.left);
  }
 }finally{game.destroy();}
});
function cornerTap(h,game,id,fx,fy){const b=game.getState().buttons.find(b=>b.id===id),s=game.getViewport().scale,p={x:b.x+(fx?b.w-1/s:1/s),y:b.y+(fy?b.h-1/s:1/s)};touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchEnd',p);h.flushFrame();}
for(const [width,height,status,top,ch,left,bottom] of devices)legacyTest(`navigation touch boundaries ${width}x${height}, capsule left ${left}`,()=>{
 const {h,game}=createLegacyFixture({windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:3,statusBarHeight:status,safeArea:{top:status,left:0,right:width,bottom:height-bottom}},menuButton:{top,bottom:top+ch,left,right:width-8,width:width-8-left,height:ch}});
 try{
  for(const entry of ['home-route','home-friends','home-album']){
   for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){
    click(h,game,entry);
    const buttons=game.getState().buttons,home=screen(game,buttons.find(b=>b.id==='page-home')),menu=screen(game,buttons.find(b=>b.id==='menu'));
    for(const b of [home,menu]){
     assert(b.w>=43.99&&b.h>=43.99,'44px touch target');assert(b.x>=0&&b.y>=status-.01);
     assert(b.x+b.w<=left-12+.01||b.y>=top+ch+6-.01,'12px horizontal capsule gap or content-row fallback');
    }
    assert(home.x-menu.x-menu.w>=11.99,'12px between home and gear');
    assert(Math.abs(home.w-home.h)<.01&&Math.abs(home.w-menu.w)<.01,'matching round navigation controls keep 44px square touch areas');
    cornerTap(h,game,'menu',fx,fy);assert.equal(game.getState().modal,'menu');
    for(const b of game.getState().buttons.filter(b=>!b.id.startsWith('modal-outside'))){const r=screen(game,b);assert(r.w>=43.99&&r.h>=43.99,`${b.id} touch target`);assert(r.x>=0&&r.y>=game.getViewport().insetTop-1&&r.x+r.w<=width&&r.y+r.h<=height-bottom);}
    cornerTap(h,game,'modal-dismiss',fx,fy);assert.equal(game.getState().modal,null);
    cornerTap(h,game,'page-home',fx,fy);assert.equal(game.getState().mode,'home');
   }
  }
  click(h,game,'home-continue');
  const nav=['menu','rules','back'].map(id=>screen(game,game.getState().buttons.find(b=>b.id===id)));
  for(let i=0;i<nav.length;i++){
   const b=nav[i];assert(b.w>=43.99&&b.h>=43.99);
   assert(b.x+b.w<=left-12+.01||b.y>=top+ch+6-.01,'all three play controls clear capsule');
   if(i)assert(nav[i].x-nav[i-1].x-nav[i-1].w>=11.99);
  }
  for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){
   const before=game.getState().pieces;
   cornerTap(h,game,'rules',fx,fy);assert.equal(game.getState().modal,'rules');
   assert(!game.getState().buttons.some(b=>['menu','rules','back'].includes(b.id)));
   click(h,game,'modal-close');assert.deepEqual(game.getState().pieces,before);
   cornerTap(h,game,'back',fx,fy);assert.equal(game.getState().mode,'chapter');
   click(h,game,'page-home');click(h,game,'home-continue');assert.deepEqual(game.getState().pieces,before);
  }
  click(h,game,'menu');
  const controls=game.getState().buttons;
  assert(controls.some(b=>b.id==='modal-restart-confirm'));
  assert(controls.some(b=>b.id==='modal-rules'));
  assert(!controls.some(b=>['modal-home','modal-chapter'].includes(b.id)));
  for(const id of ['modal-sound','modal-motion']){
   cornerTap(h,game,id,0,0);assert.equal(game.getState().modal,'menu');
   cornerTap(h,game,id,1,1);assert.equal(game.getState().modal,'menu');
  }
  const before=game.getState().pieces,close=controls.find(b=>b.id==='modal-resume');
  const p={x:close.x+close.w/2,y:close.y+close.h/2};touchPoint(h,game,'TouchStart',p);touchPoint(h,game,'TouchCancel',p);h.flushFrame();assert.equal(game.getState().modal,'menu');
  click(h,game,'modal-resume');assert.deepEqual(game.getState().pieces,before);
 }finally{game.destroy();}
});
