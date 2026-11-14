import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {getBridgeLevel} from '../../demo/phase-one/bridge-levels.js';
import {project} from '../../demo/bridge-workshop/gestures.js';
const require=createRequire(import.meta.url);
const {createPreview}=require('./runtime.js');

function mockCanvas(){const context=new Proxy({measureText(value){return {width:String(value).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2};}}, {get(target,key){if(key in target)return target[key];return ()=>{};},set(target,key,value){target[key]=value;return true;}});return {width:320,height:568,getContext:()=>context};}
function audio(){return {setPreferences(){},setScene(){},setHidden(){},activate(){},play(){},destroy(){}};}
function host(id='bridge:01',shared=null,viewport={width:320,height:568,safeBottom:34}){
 const data=shared??new Map(),listeners={},canvas=mockCanvas(),wx={
  getWindowInfo:()=>({windowWidth:viewport.width,windowHeight:viewport.height,safeArea:{bottom:viewport.height-viewport.safeBottom},pixelRatio:1}),getMenuButtonBoundingClientRect:()=>({left:viewport.width-80,top:16,bottom:48}),
  getStorageSync:key=>data.get(key)??'',setStorageSync:(key,value)=>data.set(key,String(value)),loadFont:()=>null,
  createImage(){return {set src(value){},get src(){return '';}};},createInnerAudioContext:()=>({play(){},pause(){},destroy(){}}),createWebAudioContext:()=>({}),
 };
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+name]=fn=>listeners[name]=fn;
 return {data,listeners,canvas,wx};
}
async function preview(id='bridge:01',shared=null,viewport={width:320,height:568,safeBottom:34}){const h=host(id,shared,viewport),game=await createPreview(h.wx,h.canvas,{levelId:id,audio:audio(),loadLevel:async level=>createBridge(getBridgeLevel(level))});return {...h,game};}
const touch=(id,x,y)=>({identifier:id,clientX:x,clientY:y});
function start(h,p,id=1){h.listeners.TouchStart({changedTouches:[touch(id,p.x,p.y)],touches:[touch(id,p.x,p.y)]});}
function move(h,p,id=1,all=null){h.listeners.TouchMove({changedTouches:[touch(id,p.x,p.y)],touches:all??[touch(id,p.x,p.y)]});}
function end(h,p,id=1){h.listeners.TouchEnd({changedTouches:[touch(id,p.x,p.y)],touches:[]});}
function cancel(h,p={x:0,y:0},id=1){h.listeners.TouchCancel({changedTouches:[touch(id,p.x,p.y)],touches:[]});}
const center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
const state=h=>h.game.state();
function hit(h,id){const found=state(h).painted.hits.findLast(hit=>hit.id===id);assert.ok(found,`missing hit ${id}`);return found;}
function tap(h,id){const p=center(hit(h,id));start(h,p);end(h,p);}
function tapPoint(h,p){start(h,p);end(h,p);}
function surface(h,id,axis=null,location=null){const found=state(h).painted.surfaces.findLast(face=>face.id===id&&(!axis||face.axis===axis)&&(!location||face.location===location));assert.ok(found,`missing surface ${id}/${axis}/${location}`);return found;}
function faceCenter(face){return {x:face.points.reduce((sum,p)=>sum+p.x,0)/face.points.length,y:face.points.reduce((sum,p)=>sum+p.y,0)/face.points.length};}
function beginPiece(h,id,placed=false,axis=null){const face=placed?surface(h,id,axis,'world'):surface(h,id,axis,'tray'),p=faceCenter(face);start(h,p);assert.equal(state(h).ui.drag.id,id);return p;}
function target(h,x,y,z){const drag=state(h).ui.drag,g=state(h).painted.layout.grid;return project([x+drag.grab[0],y+drag.grab[1],z+drag.grab[2]],g,state(h).ui.view);}
function dragTo(h,x,y,z,{release=true,cancel:interrupt=false}={}){const p=target(h,x,y,z);move(h,p);if(interrupt)cancel(h,p);else if(release)end(h,p);return state(h).ui.candidate;}
function place(h,id,x,y,z,{placed=false}={}){beginPiece(h,id,placed);return dragTo(h,x,y,z);}

test('B04 real touch reject returns without count or history; legal release alone reaches 3/3',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);
 beginPiece(h,'B');let candidate=dragTo(h,0,1,0,{release:false});assert.equal(candidate.valid,false);assert.equal(candidate.conflicts.length,3);
 assert.equal(Object.keys(state(h).session.state.poses).length,2);end(h,target(h,0,1,0));
 assert.equal(state(h).session.state.poses.B,undefined);assert.equal(state(h).session.history.length,2);assert.match(state(h).painted.parts.feedback,/回槽/);assert.equal(state(h).painted.hits.some(hit=>hit.id==='straighten'),false);
 place(h,'A',1,0,0,{placed:true});beginPiece(h,'B');candidate=dragTo(h,0,1,0,{release:false});assert.equal(candidate.valid,true);
 assert.equal(Object.keys(state(h).session.state.poses).length,2);end(h,target(h,0,1,0));assert.equal(Object.keys(state(h).session.state.poses).length,3);
 assert.equal(state(h).session.state.report,null);tap(h,'trial');h.game.advanceTime(2000);assert.equal(state(h).painted.parts.receipt,true);tap(h,'exit');assert.equal(state(h).view,'route');
});

test('failed trial stays editable and undo peels placement rather than the report',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);const history=state(h).session.history;
 tap(h,'trial');h.game.advanceTime(2000);assert.deepEqual(state(h).painted.parts.report,[true,true,false]);assert.equal(state(h).session.history,history);
 tap(h,'undo');assert.equal(state(h).session.state.poses.C,undefined);assert.equal(state(h).session.state.poses.A.x,1);assert.equal(state(h).session.state.report,null);
});

test('touch cancel and background clear ghosts without committing transient work',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);const before=state(h).session;
 beginPiece(h,'B');dragTo(h,0,1,0,{release:false,cancel:true});assert.equal(state(h).ui.drag,null);assert.equal(state(h).painted.parts.heldPiece,null);assert.equal(state(h).session,before);
 beginPiece(h,'B');dragTo(h,0,1,0,{release:false});h.listeners.Hide();assert.equal(state(h).ui.drag,null);assert.equal(state(h).ui.candidate,null);assert.equal(state(h).ui.panel,null);assert.equal(state(h).session,before);
});

test('B01 teaching note closes without changing the preset',async()=>{
 const h=await preview('bridge:01');tap(h,'clear-teach');assert.equal(state(h).painted.parts.feedback.includes('先看上层桥头'),false);assert.equal(Object.keys(state(h).session.state.poses).length,1);
});

test('B01 face turn, straighten, blocked trial recovery and correct completion',async()=>{
 const h=await preview('bridge:01'),face=surface(h,'B','X','tray');tapPoint(h,faceCenter(face));
 assert.notEqual(state(h).session.state.turns.B,0);assert.equal(state(h).session.history.length,1);assert.ok(hit(h,'straighten'));
 tap(h,'straighten');assert.equal(state(h).session.state.turns.B,0);assert.equal(state(h).session.history.length,2);
 place(h,'B',1,0,0);tap(h,'trial');h.game.advanceTime(2000);assert.equal(state(h).session.state.report.lower.ok,false);tap(h,'undo');
 place(h,'B',2,1,0);assert.equal(state(h).session.state.report,null);tap(h,'trial');h.game.advanceTime(2000);assert.equal(state(h).painted.parts.receipt,true);
});

test('three hint levels, close, and no-valid-step fallback keep board control with the player',async()=>{
 const h=await preview('bridge:01');tap(h,'hint');assert.equal(state(h).session.assisted,false);tap(h,'hint-more');tap(h,'hint-more');
 assert.equal(state(h).session.assisted,true);assert.equal(state(h).painted.parts.hintGhost.id,'B');assert.equal(state(h).session.state.poses.B,undefined);
 tap(h,'hint-close');place(h,'B',1,0,0);tap(h,'hint');tap(h,'hint-more');tap(h,'hint-more');
 assert.equal(state(h).painted.parts.hintCopy.includes('没有可用提示'),true);assert.equal(state(h).session.state.poses.B.x,1);
});

test('menu rows, guide swipes, direct replay and undo return the same real session',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);const before=state(h).session;
 tap(h,'menu');assert.equal(state(h).ui.panel,'menu');const row=hit(h,'toggle-music');tapPoint(h,{x:row.x+4,y:row.y+row.h/2});assert.equal(state(h).session?state(h).ui.preferences.music:false,false);
 tap(h,'rules');assert.equal(state(h).ui.panel,'guide');const area=hit(h,'guide-swipe'),from=center(area);start(h,from);move(h,{x:from.x-70,y:from.y});end(h,{x:from.x-70,y:from.y});assert.equal(state(h).ui.guidePage,1);
 tap(h,'guide-close');assert.equal(state(h).ui.panel,null);assert.equal(state(h).session,before);
 tap(h,'menu');tap(h,'reset');assert.equal(Object.keys(state(h).session.state.poses).length,0);assert.match(state(h).session?state(h).painted.parts.feedback:'',/已重开/);
 tap(h,'undo');assert.deepEqual(state(h).session.state,before.state);
});

test('cold resume restores committed board but no popup, drag or hint',async()=>{
 const shared=new Map(),first=await preview('bridge:04',shared);place(first,'A',1,1,0);place(first,'C',0,0,0);tap(first,'hint');first.game.destroy();
 const second=await preview('bridge:04',shared);assert.equal(Object.keys(second.game.state().session.state.poses).length,2);assert.equal(second.game.state().ui.panel,null);assert.equal(second.game.state().ui.drag,null);assert.equal(second.game.state().session?second.game.state().ui.hint:null,null);
});

test('two-finger roll processes both primary and secondary move events',async()=>{
 const h=await preview('bridge:01'),p=faceCenter(surface(h,'B',null,'tray'));
 start(h,p,1);start(h,{x:p.x+60,y:p.y},2);
 move(h,{x:p.x+60+30,y:p.y},2);move(h,{x:p.x+30,y:p.y},1);
 assert.notEqual(state(h).session.state.turns.B,0);assert.equal(state(h).session.history.length,1);
 cancel(h,p,1);assert.equal(state(h).ui.drag,null);
});

test('blank-board drag really rotates the camera without editing construction',async()=>{
 const h=await preview('bridge:04'),board=state(h).painted.layout.board,before=state(h).session,p={x:board.x+board.w-8,y:board.y+90};
 start(h,p);move(h,{x:p.x+200,y:p.y});end(h,{x:p.x+200,y:p.y});
 assert.notEqual(state(h).ui.view,0);assert.equal(state(h).session,before);
});

test('placed piece returns to tray without residual held art and undo restores it',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);beginPiece(h,'A',true);const tray=state(h).painted.layout.tray,p={x:tray.x+tray.w/2,y:tray.y+tray.h/2};move(h,p);end(h,p);
 assert.equal(state(h).session.state.poses.A,undefined);assert.equal(state(h).painted.parts.heldPiece,null);tap(h,'undo');assert.deepEqual(state(h).session.state.poses.A,{x:1,y:1,z:0});
});

test('held piece stays visible across tray, feedback and board until release',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);beginPiece(h,'B');
 const feedback=state(h).painted.layout.feedback;move(h,{x:feedback.x+feedback.w/2,y:feedback.y+feedback.h/2});
 assert.equal(state(h).ui.candidate,null);assert.equal(state(h).painted.parts.heldPiece.id,'B');assert.equal(state(h).painted.hits.find(hit=>hit.id==='trial').disabled,true);
 const candidate=dragTo(h,0,1,0,{release:false});assert.equal(candidate.valid,false);assert.equal(state(h).painted.parts.heldPiece.id,'B');
 end(h,target(h,0,1,0));assert.equal(state(h).painted.parts.heldPiece,null);assert.equal(state(h).session.history.length,2);
});

test('trial animates real upper/lower routes while locking edits, then restores them',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);tap(h,'trial');
 assert.ok(state(h).ui.trial);const history=state(h).session.history.length,p=faceCenter(surface(h,'B',null,'tray'));start(h,p);assert.equal(state(h).ui.drag,null);
 h.game.advanceTime(450);assert.equal(state(h).painted.parts.trial.phase,'upper');h.game.advanceTime(650);assert.equal(state(h).painted.parts.trial.phase,'lower');
 h.game.advanceTime(900);assert.equal(state(h).ui.trial,null);assert.equal(state(h).painted.parts.receipt,false);assert.deepEqual(state(h).painted.parts.report,[true,true,false]);
 assert.equal(state(h).session.history.length,history);tap(h,'trial');assert.equal(state(h).session.history.length,history);
});

test('3/3 trial shows receipt only after animation; reduced motion shows the same result immediately',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,0,0);place(h,'C',0,0,0);place(h,'B',0,1,0);tap(h,'trial');
 assert.ok(state(h).ui.trial);assert.equal(state(h).painted.parts.receipt,false);h.game.advanceTime(2000);assert.equal(state(h).ui.trial,null);assert.equal(state(h).painted.parts.receipt,true);
 const quiet=await preview('bridge:04');place(quiet,'A',1,1,0);place(quiet,'C',0,0,0);tap(quiet,'menu');tap(quiet,'toggle-motion');tap(quiet,'continue');tap(quiet,'trial');assert.equal(quiet.game.state().ui.trial,null);assert.deepEqual(quiet.game.state().painted.parts.report,[true,true,false]);
});

test('B04 specific hint names and ghosts A from the same validated action',async()=>{
 const h=await preview('bridge:04');tap(h,'hint');tap(h,'hint-more');tap(h,'hint-more');
 assert.equal(state(h).painted.parts.hintGhost.id,'A');assert.match(state(h).painted.parts.hintCopy,/A 保持初始朝向/);assert.doesNotMatch(state(h).painted.parts.hintCopy,/B 保持初始朝向/);
 assert.equal(Object.keys(state(h).session.state.poses).length,0);
});

test('B04 multi-piece tray exposes straighten and one undo restores the turn',async()=>{
 for(const viewport of [{width:320,height:568,safeBottom:34},{width:390,height:844,safeBottom:0}]){
  const h=await preview('bridge:04',null,viewport);tapPoint(h,faceCenter(surface(h,'B','X','tray')));const turned=state(h).session.state.turns.B;assert.notEqual(turned,0);
  const button=hit(h,'straighten');assert.equal(button.disabled,false);tap(h,'straighten');assert.equal(state(h).session.state.turns.B,0);assert.equal(state(h).session.history.length,2);
  tap(h,'undo');assert.equal(state(h).session.state.turns.B,turned);
 }
});

test('390 B01 straighten visible point and both-size edges do not hit the piece or toolbar',async()=>{
 for(const viewport of [{width:320,height:568,safeBottom:34},{width:390,height:844,safeBottom:0}]){
  const h=await preview('bridge:01',null,viewport);tapPoint(h,faceCenter(surface(h,'B','X','tray')));assert.notEqual(state(h).session.state.turns.B,0);
  if(viewport.width===390)tapPoint(h,{x:182,y:705});else tap(h,'straighten');assert.equal(state(h).session.state.turns.B,0);
  const button=hit(h,'straighten');for(const point of [{x:button.x+button.w/2,y:button.y+button.h/2},{x:button.x+button.w/2,y:button.y+1},{x:button.x+button.w/2,y:button.y+button.h-1},{x:button.x+1,y:button.y+button.h/2},{x:button.x+button.w-1,y:button.y+button.h/2}]){
   tapPoint(h,faceCenter(surface(h,'B','X','tray')));tapPoint(h,point);assert.equal(state(h).session.state.turns.B,0);
  }
 }
});

test('trial shows each active route and restores every original observation and placement layer',async()=>{
 for(const cut of [0,1,2]){
  const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);const o=state(h).painted.layout.observe;start(h,{x:o.stops[cut],y:o.track.y});end(h,{x:o.stops[cut],y:o.track.y});tap(h,'layer-up');
  tap(h,'trial');assert.equal(state(h).ui.cut,1);h.game.advanceTime(450);assert.equal(state(h).painted.parts.trial.phase,'upper');h.game.advanceTime(650);assert.equal(state(h).ui.cut,2);assert.equal(state(h).painted.parts.trial.phase,'lower');
  h.game.advanceTime(900);assert.equal(state(h).ui.trial,null);assert.equal(state(h).ui.cut,cut);assert.equal(state(h).ui.layer,1);assert.deepEqual(state(h).painted.parts.report,[true,true,false]);
 }
});

test('trial blocks blank orbit even when the touch ends after the result',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);tap(h,'trial');const board=state(h).painted.layout.board,p={x:board.x+board.w-8,y:board.y+90};
 start(h,p);move(h,{x:p.x+200,y:p.y});assert.equal(state(h).ui.view,0);h.game.advanceTime(2000);end(h,{x:p.x+200,y:p.y});assert.equal(state(h).ui.view,0);
 start(h,p);move(h,{x:p.x+200,y:p.y});end(h,{x:p.x+200,y:p.y});assert.equal(state(h).ui.view,90);
});

test('reduced motion keeps the current observation while returning the same diagnosis',async()=>{
 const h=await preview('bridge:04');place(h,'A',1,1,0);place(h,'C',0,0,0);const o=state(h).painted.layout.observe;start(h,{x:o.stops[2],y:o.track.y});end(h,{x:o.stops[2],y:o.track.y});tap(h,'menu');tap(h,'toggle-motion');tap(h,'continue');tap(h,'trial');
 assert.equal(state(h).ui.trial,null);assert.equal(state(h).ui.cut,2);assert.deepEqual(state(h).painted.parts.report,[true,true,false]);
});

test('observation never changes placement layer; button gaps do not activate neighbours',async()=>{
 const h=await preview('bridge:04'),observe=hit(h,'observe'),p={x:observe.x+observe.w-2,y:observe.y+observe.h/2};start(h,p);end(h,p);
 assert.equal(state(h).ui.cut,2);assert.equal(state(h).ui.layer,0);const before=state(h).session;
 const buttons=state(h).painted.layout.tools.buttons,gap={x:(buttons[0].touch.x+buttons[0].touch.w+buttons[1].touch.x)/2,y:buttons[0].touch.y+10};tapPoint(h,gap);assert.equal(state(h).session,before);
 tap(h,'layer-up');assert.equal(state(h).ui.layer,1);assert.equal(state(h).ui.cut,2);
});
