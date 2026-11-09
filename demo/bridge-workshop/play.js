import * as B from '../fusion-lab/bridge.js';
import {create,step,encode,decode,SAVE_KEY,candidate} from './model.js';
import {loadArt,render,hitSurface,layout} from './view.js';
import {surfacePoint,dragPose,turnGrip,pair,pairDelta,cutModes,clamp,elevRatio,elevLevel,ELEV_MIN,ELEV_MAX,advanceSpin} from './gestures.js';
import {createFeel} from './feel.js';
const canvas=document.querySelector('canvas'),status=document.querySelector('#status'),access=document.querySelector('#accessible');
const params=new URLSearchParams(location.search),key=SAVE_KEY+(params.has('test')?'-test':params.has('preview')?'-preview':'');
let m=create(),ui={screen:'play',modal:null,cut:0,cutTarget:0,view:0,viewFrom:0,viewTo:0,viewT:1,elev:0.48,elevFrom:0.48,elevTo:0.48,elevT:1,animation:2000,pointer:null,bounce:null,flash:null,settle:null,saveError:''},diag,ready=false,blockedSave=false,raf=0,last=0,hold=null,dual=null,pairPending=false,saveTimer=0,viewportSize=null;
// Both camera axes are free: dragging turns and tilts the board by hand.
const CAM_GAIN=0.5,ELEV_GAIN=0.0016;
const ease=t=>1-Math.pow(1-t,3);
const pointers=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const feel=createFeel();
try{m=decode(localStorage.getItem(key));ui.cut=ui.cutTarget=cutModes.indexOf(m.mode);ui.view=m.session.state.view*90;ui.elev=elevRatio(m.session.state.elev);}catch{blockedSave=true;ui.saveError='记录无法读取；原记录保留，可重置。';}
feel.setEnabled(m.sound!==false);
function persist(){clearTimeout(saveTimer);saveTimer=0;if(blockedSave)return false;try{localStorage.setItem(key,encode(m));ui.saveError='';return true;}catch{ui.saveError='保存失败；局面保留，请稍后重试。';return false;}}
function queueSave(){if(!blockedSave&&!saveTimer)saveTimer=setTimeout(()=>{persist();requestDraw();},150);}
function apply(e){const before=m.session,mode=m.mode;m=step(m,e);if(before!==m.session||mode!==m.mode)queueSave();}
function updateViewport(){const css=getComputedStyle(document.querySelector('main'));viewportSize={width:Math.min(430,innerWidth),height:Math.min(932,(globalThis.visualViewport?.height??innerHeight)-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom))};}
function viewport(){if(!viewportSize)updateViewport();return viewportSize;}
// Put the camera back square-on. The shelf is drawn in a fixed frame, so a piece
// must reach the board square-on or it would change shape on the way across.
function camSquare(){if(ui.viewT>=1&&ui.elevT>=1&&ui.view===0&&Math.abs(ui.elev-0.48)<0.001)return;ui.viewFrom=ui.view;ui.viewTo=0;ui.viewT=0;ui.elevFrom=ui.elev;ui.elevTo=0.48;ui.elevT=0;apply({type:'cam',view:0,elev:0});animate();}
function draw(){if(!ready)return;const {width:W,height:H}=viewport();canvas.style.width=W+'px';canvas.style.height=H+'px';diag=render(canvas,m,{...ui,grip:hold?.grab,dragZ:hold?.z,pickup:hold?.pickup,spin:heldSpin()},W,H);status.textContent=ui.saveError||(B.complete(m.session.state)?'上下两路已通行':'');
 const sig=diag.regions.filter(r=>['undo','reset','trial','hint','sound','place-up','place-down','exit','enter','lab','close','reset-yes'].includes(r.id)).map(r=>r.id).join(',')+'|'+ui.screen;
 if(access.dataset.signature!==sig){access.dataset.signature=sig;access.replaceChildren();for(const id of sig.split('|')[0].split(',')){if(!names[id])continue;const b=document.createElement('button');b.textContent=names[id];b.onclick=()=>act(id);access.append(b);}if(ui.screen==='play'&&!ui.modal){const range=document.createElement('input');range.type='range';range.min=0;range.max=2;range.step=1;range.value=ui.cutTarget;range.setAttribute('aria-label','剖层：整体、上层、下层');range.oninput=()=>cut(+range.value);access.append(range);}}
}
const names={undo:'撤销',reset:'重置',trial:'试跑',hint:'提示',sound:'声音','place-up':'放到上层','place-down':'放到下层',exit:'保存并返回',enter:'继续搭建',lab:'返回任务册',close:'继续搭建','reset-yes':'确认重置'};
function heldSpin(){if(hold?.relax)return {...hold.relax.spin,deg:hold.relax.spin.deg*(1-ease(Math.min(1,hold.relax.age/140)))};return hold?.spin;}
function relaxSpin(){if(!hold)return;if(hold.spin&&Math.abs(hold.spin.deg)>.01)hold.relax={spin:hold.spin,age:0};hold.spin=null;hold.carry=0;animate();}
function effects(ms){if(hold?.relax){hold.relax.age+=ms;if(hold.relax.age>=140)hold.relax=null;}ui.cut+= (ui.cutTarget-ui.cut)*Math.min(1,ms/100);if(Math.abs(ui.cut-ui.cutTarget)<.005)ui.cut=ui.cutTarget;
 if(ui.viewT<1){ui.viewT=Math.min(1,ui.viewT+ms/240);ui.view=ui.viewFrom+(ui.viewTo-ui.viewFrom)*ease(ui.viewT);}
 if(ui.elevT<1){ui.elevT=Math.min(1,ui.elevT+ms/240);ui.elev=ui.elevFrom+(ui.elevTo-ui.elevFrom)*ease(ui.elevT);}
 if(ui.settle){ui.settle.age+=ms;if(ui.settle.age>=220)ui.settle=null;}
ui.animation=Math.min(2000,ui.animation+ms);if(ui.bounce){ui.bounce.elapsed+=ms;if(ui.bounce.elapsed>=260)ui.bounce=null;}if(ui.flash){ui.flash.elapsed+=ms;if(ui.flash.elapsed>=350)ui.flash=null;}}
function tick(t){const dt=last?Math.min(50,t-last):16;last=t;if(pairPending)processPair();effects(dt);if(m.drag&&ui.pointer)movePiece(ui.pointer,false);draw();if(!document.hidden&&(ui.cut!==ui.cutTarget||ui.viewT<1||ui.elevT<1||ui.settle||ui.bounce||ui.flash||hold?.relax||pairPending||ui.animation<2000))raf=requestAnimationFrame(tick);else{raf=0;last=0;}}
// All continuous inputs and animations share one frame scheduler.
function requestDraw(){if(document.hidden)return;if(!raf){last=0;raf=requestAnimationFrame(tick);}}
function animate(){if(reduced.matches){effects(5000);draw();return;}requestDraw();}
function clearPointers(){pairPending=false;const ids=[...pointers.keys()];pointers.clear();hold=null;dual=null;ui.pointer=null;for(const id of ids)try{canvas.releasePointerCapture(id);}catch{}}
function bounce(from,origin,id){ui.bounce={from:{...from},origin,id,state:structuredClone(m.session.state),elapsed:0};animate();}
function cancelHold(visual=false){if(!m.drag){clearPointers();if(!visual)ui.bounce=null;return;}const d=m.drag,p=ui.pointer??{x:diag.width/2,y:diag.height/2};apply({type:'cancel'});clearPointers();persist();if(visual)bounce(p,d.origin,d.id);else{ui.bounce=null;draw();}}
function act(id){if(id==='place-up'||id==='place-down'){place(id==='place-up'?1:0);return;}if(m.drag)return;if(id==='reset'){ui.modal='reset';draw();return;}if(id==='close'){ui.modal=null;draw();return;}if(id==='reset-yes'){m=create();blockedSave=false;ui={...ui,modal:null,cut:0,cutTarget:0,view:0,viewFrom:0,viewTo:0,viewT:1,elev:0.48,elevFrom:0.48,elevTo:0.48,elevT:1,bounce:null,flash:null,settle:null,animation:2000};feel.setEnabled(m.sound!==false);persist();draw();return;}
 if(id==='exit'){if(!persist()&&!blockedSave){draw();return;}ui.screen='route';draw();return;}if(id==='enter'){ui.screen='play';draw();return;}if(id==='lab'){if(persist()||blockedSave)location.href='../fusion-lab/?id=bridge#title';else draw();return;}
 if(id==='sound'){m={...m,sound:m.sound===false};feel.setEnabled(m.sound!==false);persist();draw();return;}
 if(id==='hint'){apply({type:'hint'});if(m.sound!==false)feel.hint();const h=m.hint;
  // Show the layer the target lives on, so the ghost is not hidden in the other one.
  if(h&&h.stage==='guide'&&h.cell)cut(h.cell.z?1:2);
  draw();return;}
 if(id==='undo'){apply({type:'undo'});ui.bounce=null;ui.flash=null;ui.settle=null;draw();return;}if(id==='trial'){apply({type:'trial'});if(m.sound!==false&&B.complete(m.session.state))feel.win();ui.animation=0;animate();}}
function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*diag.width/r.width,y:(e.clientY-r.top)*diag.height/r.height};}
function inRect(p,r){return p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;}
function region(p){return [...diag.regions].reverse().find(r=>inRect(p,r));}
function movePiece(p,schedule=true){if(!m.drag||!hold)return;ui.pointer=p;const a=diag.layout.stage;if(inRect(p,a)&&!inRect(p,diag.layout.slider)){apply({type:'move',pose:dragPose(p,hold.grab,hold.z,layout(diag.width,diag.height,ui.elev).g,ui.view,false)});}else apply({type:'move',pose:null});if(schedule)requestDraw();}
// The held body turns with the fingers. A quarter turn is committed when the
// spin reaches 90 degrees, so the history still holds one entry per quarter turn
// and the visual never jumps at the moment of the commit.
function spinTo(axis,degrees){
 if(!hold)return;
 const next=advanceSpin(hold.spin,axis,degrees);hold.spin=next.spin;
 if(next.turn){const cells=B.ORIENTATIONS[m.drag.id][m.session.state.turns[m.drag.id]];
  hold.grab=turnGrip(hold.grab,cells,axis,next.turn);
  apply({type:'turn',axis,direction:next.turn});hold.rotated=true;
  if(m.sound!==false)feel.rotate();}
}
function turn(axis,direction=1){if(!m.drag||!hold)return;const cells=B.ORIENTATIONS[m.drag.id][m.session.state.turns[m.drag.id]];hold.grab=turnGrip(hold.grab,cells,axis,direction);hold.spin=null;hold.relax=null;hold.carry=0;apply({type:'turn',axis,direction});if(m.sound!==false)feel.rotate();hold.rotated=true;hold.axis=axis;movePiece(ui.pointer);}
function processPair(){pairPending=false;if(!hold||!dual)return;const first=pointers.get(hold.pointer),second=[...pointers.values()].find(v=>v.role==='second');if(!first||!second)return;const now=pair(first.point,second.point),d=pairDelta(dual,now,hold.spin?.axis);if(d){
  // A small dead zone that carries over, so a slow deliberate turn still moves.
  hold.carry+=d.degrees;
  const dead=d.axis==='Z'?1.5:3;
  if(Math.abs(hold.carry)>dead){
   const applied=hold.carry-Math.sign(hold.carry)*dead;
   hold.carry=Math.sign(hold.carry)*dead;
   spinTo(d.axis,applied);
  }
  if(Math.abs(d.degrees)>.001){second.changed=true;hold.moved=true;}}
dual=now;movePiece(first.point);}
function cut(value){ui.cutTarget=clamp(value,0,2);apply({type:'mode',value:cutModes[Math.round(ui.cutTarget)]});animate();}
// The layer a held piece will land on, chosen while it is in your hand.
function place(value){apply({type:'place',value});if(m.drag&&ui.pointer){hold.z=value;movePiece(ui.pointer);}draw();}
function cutAt(p){cut((p.y-diag.layout.slider.y-22)/diag.layout.slider.spacing);}
canvas.addEventListener('pointerdown',e=>{if(!ready||ui.bounce)return;e.preventDefault();const p=point(e),r=region(p);try{canvas.setPointerCapture(e.pointerId);}catch{}
 if(r?.id==='cut'&&ui.screen==='play'&&!ui.modal){pointers.set(e.pointerId,{point:p,start:p,role:'cut'});cutAt(p);return;}
 if(r?.id==='hint'&&ui.screen==='play'&&!ui.modal){pointers.set(e.pointerId,{point:p,start:p,role:'button',id:'hint',moved:false});return;}
 if(r?.id==='sound'&&ui.screen==='play'&&!ui.modal){pointers.set(e.pointerId,{point:p,start:p,role:'button',id:'sound',moved:false});return;}
 if((r?.id==='place-up'||r?.id==='place-down')&&ui.screen==='play'&&!ui.modal){act(r.id);return;}
 if(hold){if([...pointers.values()].some(v=>v.role==='second'))return;hold.relax=null;hold.carry=0;pointers.set(e.pointerId,{point:p,start:p,role:'second',time:performance.now(),changed:false});dual=pair(pointers.get(hold.pointer).point,p);return;}
 if(pointers.size)return;
 if(ui.screen==='play'&&!ui.modal){const face=hitSurface(p,diag),id=face?.id||(r?.id.startsWith('piece-')?r.id.slice(-1):null);if(id){const pose=m.session.state.poses[id],cells=B.ORIENTATIONS[id][m.session.state.turns[id]],grip=face?surfacePoint(p,face).map((n,i)=>n-(face.location==='world'?[pose.x,pose.y,pose.z][i]:0)):[0,1,2].map(i=>(Math.max(...cells.map(c=>c[i]))+1)/2);hold={pointer:e.pointerId,start:p,axis:face?.axis??'Z',direction:face?.direction??1,moved:false,rotated:false,grab:grip,spin:null,relax:null,carry:0,pickup:pose?null:{y:p.y,u:(face??diag.surfaces.find(f=>f.id===id&&f.location==='drawer')).grid.u},z:pose?.z??(m.hint?.id===id&&m.hint.cell?m.hint.cell.z:m.session.state.layer),time:performance.now()};pointers.set(e.pointerId,{point:p,start:p,role:'piece'});apply({type:'begin',id});if(!pose)camSquare();if(m.sound!==false)feel.pick();ui.flash=null;movePiece(p);return;}}
 const role=ui.screen==='play'&&!ui.modal&&inRect(p,diag.layout.stage)?'orbit':'button';pointers.set(e.pointerId,{point:p,start:p,startX:p.x,startY:p.y,role,id:r?.id,moved:false});
});
canvas.addEventListener('pointermove',e=>{const item=pointers.get(e.pointerId);if(!item)return;e.preventDefault();const p=point(e);item.point=p;if(Math.hypot(p.x-item.start.x,p.y-item.start.y)>7)item.moved=true;if(item.role==='cut'){cutAt(p);return;}
 if(hold){if(e.pointerId===hold.pointer&&Math.hypot(p.x-hold.start.x,p.y-hold.start.y)>7)hold.moved=true;const second=[...pointers.values()].find(v=>v.role==='second');if(second){pairPending=true;requestDraw();}else if(e.pointerId===hold.pointer)movePiece(p);return;}
 if(item.role==='orbit'){const dx=p.x-item.startX,dy=p.y-item.startY;
  if(Math.abs(dx)>1){ui.viewT=1;ui.view=(ui.view+dx*CAM_GAIN+360)%360;item.startX=p.x;item.moved=true;}
  if(Math.abs(dy)>3){ui.elevT=1;ui.elev=clamp(ui.elev+dy*ELEV_GAIN,ELEV_MIN,ELEV_MAX);item.startY=p.y;item.moved=true;}
  requestDraw();}
});
canvas.addEventListener('pointerup',e=>{const item=pointers.get(e.pointerId);if(!item)return;e.preventDefault();const p=point(e);item.point=p;if(Math.hypot(p.x-item.start.x,p.y-item.start.y)>7){item.moved=true;if(hold?.pointer===e.pointerId)hold.moved=true;}processPair();
 if(item.role==='cut'){pointers.delete(e.pointerId);ui.cutTarget=Math.round(ui.cutTarget);cut(ui.cutTarget);return;}
 if(item.role==='second'){if(hold&&!item.changed&&!item.moved&&performance.now()-item.time<350)turn(hold.axis,1);pointers.delete(e.pointerId);dual=null;relaxSpin();return;}
 if(hold&&e.pointerId===hold.pointer){const g=hold,d=m.drag,id=d.id,origin=d.origin;const tap=!g.moved&&!g.rotated&&performance.now()-g.time<350;
  if(tap){apply({type:'cancel'});clearPointers();apply({type:'turn',id,axis:g.axis,direction:g.direction});persist();if(m.sound!==false)feel.rotate();if(m.outcome==='blocked-turn'){ui.flash={point:p,elapsed:0};animate();}else draw();return;}
  movePiece(p);const toDrawer=inRect(p,diag.drawer);const rest=heldSpin(),grip=[...hold.grab];apply({type:'release',toDrawer});clearPointers();persist();if(m.outcome==='bounce'){if(m.sound!==false)feel.reject();bounce(p,origin,id);}else{if(rest&&Math.abs(rest.deg)>0.5)ui.settle={id,age:0,spin:rest,grip};if(m.sound!==false)feel.drop();animate();draw();}return;
 }
 if(item.role==='orbit'&&item.moved){const v=((Math.round(ui.view/90)%4)+4)%4,el=elevLevel(ui.elev);if(v!==m.session.state.view||el!==m.session.state.elev)apply({type:'cam',view:v,elev:el});}
 pointers.delete(e.pointerId);if(item.role==='button'&&!item.moved&&region(p)?.id===item.id)act(item.id);draw();
});
function interrupted(e){const item=pointers.get(e.pointerId);if(!item)return;
 // The system can steal the second finger (notification pull-down, incoming
 // call) while the first finger still holds the piece: drop only that finger.
 if(item.role==='second'){pointers.delete(e.pointerId);dual=null;pairPending=false;relaxSpin();draw();return;}
 if(hold)cancelHold(true);else{pointers.delete(e.pointerId);ui.cutTarget=Math.round(ui.cutTarget);cut(ui.cutTarget);}}
canvas.addEventListener('pointercancel',interrupted);canvas.addEventListener('lostpointercapture',interrupted);
canvas.addEventListener('contextmenu',e=>e.preventDefault());let wheelTime=0;
canvas.addEventListener('wheel',e=>{if(!hold)return;e.preventDefault();const now=performance.now();if(now-wheelTime<100)return;wheelTime=now;turn(hold.axis,e.deltaY>=0?1:-1);},{passive:false});
addEventListener('keydown',e=>{if(e.key==='Escape'){cancelHold(true);ui.modal=null;draw();}if(e.key.toLowerCase()==='r'&&hold){e.preventDefault();turn(hold.axis,e.shiftKey?-1:1);}if(e.key==='f'&&!e.metaKey&&!e.ctrlKey){if(document.fullscreenElement)document.exitFullscreen?.();else canvas.requestFullscreen?.().catch(()=>{});}});
function suspend(){cancelHold();ui.bounce=null;ui.flash=null;ui.settle=null;effects(5000);cancelAnimationFrame(raf);raf=0;last=0;persist();draw();}
function resized(){cancelHold();updateViewport();draw();}
addEventListener('resize',resized);globalThis.visualViewport?.addEventListener('resize',resized);
addEventListener('blur',suspend);addEventListener('pagehide',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else animate();});
window.advanceTime=ms=>{cancelAnimationFrame(raf);raf=0;last=0;if(pairPending)processPair();effects(Math.max(0,ms));draw();};
window.render_game_to_text=()=>JSON.stringify({screen:ui.screen,modal:ui.modal,state:m.session.state,drag:m.drag,candidate:candidate(m),undo:m.session.history.length,complete:B.complete(m.session.state),inspection:B.inspect(m.session.state),collapsed:m.collapsed,cut:ui.cut,cutTarget:ui.cutTarget,bounce:ui.bounce?{id:ui.bounce.id,elapsed:ui.bounce.elapsed}:null,saveError:ui.saveError,regions:diag?.regions??[],surfaces:diag?.surfaces??[],grid:diag?.grid,drawer:diag?.drawer,stage:diag?.layout.stage,gesture:hold?{axis:hold.axis,grab:hold.grab,z:hold.z,moved:hold.moved,rotated:hold.rotated}:null,camera:{view:ui.view,elev:ui.elev,spin:heldSpin()??null},hint:m.hint||null,cachePixels:diag?.cachePixels,viewport:viewport(),textIssues:diag?.textIssues??[],coordinates:'world x east, y south, z upper. Face tap normal gives turn axis; two-finger twist Z, horizontal roll Y, vertical tumble X. Only pointer release places. No selection or confirmation mode.'});
try{await loadArt();ready=true;document.querySelector('#loading').remove();draw();}catch{document.querySelector('#loading').textContent='素材加载未完成，请刷新重试。';}
