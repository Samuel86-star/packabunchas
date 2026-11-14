import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createBridgeLayout}=require('./layout.js');
const rect=(x,y,w,h)=>({x,y,w,h});
const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
const covers=(outer,inner)=>outer.x<=inner.x&&outer.y<=inner.y&&outer.x+outer.w>=inner.x+inner.w&&outer.y+outer.h>=inner.y+inner.h;

test('320 approved anchors and safe line are exact',()=>{
 const l=createBridgeLayout({width:320,height:568,safeBottom:34,capsuleCenter:32,capsuleLeft:240});
 assert.equal(l.compact,true);assert.deepEqual(l.target,rect(14,49,292,45));
 assert.deepEqual(l.board,rect(14,102,292,254));assert.deepEqual(l.feedback,rect(14,364,292,28));
 assert.deepEqual([l.tray.x,l.tray.y,l.tray.w,l.tray.h],[14,403,292,72]);assert.deepEqual(l.tray.straighten.face,rect(124,449,72,22));assert.deepEqual([l.tools.x,l.tools.y,l.tools.w,l.tools.h],[14,483,292,50]);
 assert.deepEqual(l.grid,{ox:160,oy:213,u:30.5,v:15.4,h:29});
 assert.equal(l.tools.buttons[0].face.y+l.tools.buttons[0].face.h,528);
 assert.equal(l.tools.buttons[0].touch.y+l.tools.buttons[0].touch.h,530);
 assert.ok(l.tools.buttons.every(button=>button.touch.y+button.touch.h<=534));
 assert.ok(l.tools.buttons.every(button=>covers(button.touch,button.face)));
});

test('390 approved anchors and full 49 px tool faces are exact',()=>{
 const l=createBridgeLayout({width:390,height:844,safeBottom:0,capsuleCenter:42,capsuleLeft:310});
 assert.equal(l.compact,false);assert.deepEqual(l.target,rect(18,80,354,67));
 assert.deepEqual(l.board,rect(18,157,354,399));assert.deepEqual(l.feedback,rect(18,566,354,47));
 assert.deepEqual([l.tray.x,l.tray.y,l.tray.w,l.tray.h],[18,631,354,115]);assert.deepEqual(l.tray.straighten.face,rect(149,703,92,30));assert.deepEqual([l.tools.x,l.tools.y,l.tools.w,l.tools.h],[18,762,354,59]);
 assert.deepEqual(l.grid,{ox:195,oy:350,u:46,v:24,h:45});
 assert.ok(l.tools.buttons.every(button=>button.face.h===49&&covers(button.touch,button.face)));
 assert.equal(l.tools.buttons[0].touch.y,767);assert.equal(l.tools.buttons[0].touch.y+l.tools.buttons[0].touch.h,816);
});

test('observation, independent layers, navigation and toolbar have disjoint 44 px targets',()=>{
 for(const [width,height,safeBottom]of [[320,568,34],[390,844,0]]){
  const l=createBridgeLayout({width,height,safeBottom,capsuleCenter:32,capsuleLeft:240});
  assert.ok(l.observe.touch.h>=44);assert.ok(l.nav.back.w>=44&&l.nav.back.h>=44);assert.ok(l.nav.menu.w>=44&&l.nav.menu.h>=44);
  assert.equal(overlap(l.nav.back,l.nav.menu),0);
  assert.equal(overlap(l.layers[0].touch,l.layers[1].touch),0);
  assert.ok(l.layers.every(layer=>layer.touch.w>=44&&layer.touch.h>=44&&covers(layer.touch,layer.face)));
  for(let i=0;i<l.tools.buttons.length;i++){
   const button=l.tools.buttons[i];assert.ok(button.touch.w>=44&&button.touch.h>=44);
   if(i)assert.equal(overlap(button.touch,l.tools.buttons[i-1].touch),0);
  }
 }
});

test('320 straighten target clears lifted piece and toolbar; 390 clears unshifted piece',()=>{
 const small=createBridgeLayout({width:320,height:568,safeBottom:34});
 assert.deepEqual(small.tray.straighten.face,rect(124,449,72,22));
 assert.equal(small.tray.straighten.touch.h,44);assert.equal(small.tray.selectedPieceLift,6);assert.equal(small.tray.selectedCenterY,434);
 assert.ok(447.23-small.tray.selectedPieceLift<small.tray.straighten.touch.y);
 assert.ok(small.tray.straighten.touch.y+small.tray.straighten.touch.h<=small.tools.buttons[0].touch.y);
 assert.equal(overlap(small.tray.straighten.touch,small.tools.buttons[0].touch),0);
 const large=createBridgeLayout({width:390,height:844,safeBottom:0});
 assert.deepEqual(large.tray.straighten.face,rect(149,703,92,30));assert.equal(large.tray.selectedPieceLift,0);
 assert.ok(694.845<large.tray.straighten.touch.y);assert.ok(covers(large.tray.straighten.touch,large.tray.straighten.face));
});

test('menu, three guide pages and hint notes use approved geometry',()=>{
 const small=createBridgeLayout({width:320,height:568,safeBottom:34});
 assert.deepEqual(small.menu.bounds,rect(36,118,248,306));assert.equal(small.menu.switchRows.length,3);
 assert.deepEqual(small.guide.bounds,rect(16,48,288,466));assert.deepEqual(small.guide.illustration,rect(31,130,258,244));
 assert.deepEqual(small.guide.closeTouch,rect(252,52,44,44));assert.deepEqual(small.guide.continue,rect(36,449,248,44));
 assert.deepEqual(small.hint.bounds,rect(14,360,292,38));assert.deepEqual(small.hint.moreTouch,rect(198,357,54,44));
 const large=createBridgeLayout({width:390,height:844,safeBottom:0});
 assert.deepEqual(large.menu.bounds,rect(44,241,302,346));assert.deepEqual(large.guide.bounds,rect(20,82,350,678));
 assert.deepEqual(large.guide.illustration,rect(38,186,314,397));assert.deepEqual(large.hint.moreTouch,rect(235,567,78,44));
});
