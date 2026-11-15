const {createStarChartSession}=require('./dist/demo/star-chart-puzzle/session.js');
const {getStarChartLevel}=require('./dist/demo/star-chart-puzzle/levels.js');
const {render,renderRoute,rectContains}=require('./dist/demo/star-chart-puzzle/presentation.js');
const {STAR_CHART_ART,STAR_CHART_FINISH_MARKS}=require('./dist/demo/star-chart-puzzle/art.js');

async function createPreview(wx,canvas,{levelId:levelIdInput='J04',host={}}={}){
 const c=canvas.getContext('2d'),storage={getItem:key=>wx.getStorageSync(key)||null,setItem:(key,value)=>wx.setStorageSync(key,value)},sessions=new Map();
 let levelId=levelIdInput,level=getStarChartLevel(levelId);
 function makeSession(id){if(!sessions.has(id))sessions.set(id,createStarChartSession({level:getStarChartLevel(id),storage,key:`packabunchas.wechat.jigsaw-preview.v1.${id}`,host:host.write?host:null}));return sessions.get(id);}
 let session=makeSession(levelId);
 const audio=host.audio??(typeof wx.createInnerAudioContext==='function'&&typeof wx.createWebAudioContext==='function'?require('./dist/demo/audio.js').createGameAudio({createAudio:()=>wx.createInnerAudioContext(),createContext:()=>wx.createWebAudioContext(),resolve:file=>'assets/audio/'+file,now:()=>performance.now(),onError:()=>{}}):null);
 const finishDuration=()=>STAR_CHART_FINISH_MARKS[levelId]?1700:1550;
 const assets=new Map(),ui={pressed:null,drag:null,trayOffset:0,finishVisual:null};let frame=null,painted=null,active=null,hidden=false,closed=false,view='play',finishTimer=null,finishRemaining=finishDuration(),finishStartedAt=0;
 const requestFrame=callback=>typeof requestAnimationFrame==='function'?requestAnimationFrame(callback):setTimeout(callback,16);
 let trayFramePending=false,traySettle=null;
 const commonAssets=Object.entries(STAR_CHART_ART).filter(([,spec])=>!spec.kind).map(([id])=>id);
 function requiredAssets(){return [...commonAssets,`net-${levelId.toLowerCase()}`];}
 function draw(){if(closed||hidden||!frame)return;if(view==='route'){painted=renderRoute(c,frame,['J01','J04','J07','J21'].map(getStarChartLevel),levelId,assets);return;}if(!requiredAssets().every(id=>assets.has(id)))return;const overlay=session.snapshot().state.overlay;if(overlay==='guide'&&!assets.has(`guide-0${session.snapshot().state.guidePage??1}-${frame.width<350||frame.height<700?320:390}`))return;painted=render(c,frame,level,session.snapshot(),ui,assets);}
 function drawTrayFrame(){
  if(trayFramePending||hidden||closed)return;
  trayFramePending=true;requestFrame(()=>{
   trayFramePending=false;if(hidden||closed)return;
   if(traySettle){
    const progress=Math.min(1,(performance.now()-traySettle.started)/140);
    ui.trayOffset=traySettle.from*(1-progress)**3;
    if(progress===1)traySettle=null;
   }
   draw();if(traySettle)drawTrayFrame();
  });
 }
 function moveTray(dx){
  const {state,view,layout}=painted,next=state.page+(dx<0?1:-1);
  ui.trayOffset=view.pageCount<=1?0:next<1||next>view.pageCount?Math.sign(dx)*Math.min(20,Math.abs(dx)*.25):Math.max(-layout.trayPageStride,Math.min(layout.trayPageStride,dx));
 }
 function releaseTray(dx,dy){
  const {state,view,layout}=painted,direction=dx<0?1:-1,next=state.page+direction;
  moveTray(dx);
  if(Math.abs(dx)>=28&&Math.abs(dx)>Math.abs(dy)&&next>=1&&next<=view.pageCount){
   session.dispatch({type:'page',page:next});ui.trayOffset+=direction*layout.trayPageStride;
  }
  if(ui.trayOffset&&!session.snapshot().preferences.reducedMotion){
   traySettle={from:ui.trayOffset,started:performance.now()};drawTrayFrame();
  }else ui.trayOffset=0;
  draw();
 }
 function point(touch){return {x:touch.clientX??touch.x??touch.pageX,y:touch.clientY??touch.y??touch.pageY};}
 function touchOf(event,id,end=false){const matches=touch=>id===undefined||touch.identifier===id;return Array.from(event.changedTouches??[]).find(matches)??(end?undefined:Array.from(event.touches??[]).find(matches));}
 function hitAt(p){return painted?.hits.findLast(hit=>rectContains(p,hit));}
 function clearFinish(reset=true){
  if(finishTimer!==null){clearTimeout(finishTimer);finishTimer=null;}
  if(reset){finishRemaining=finishDuration();ui.finishVisual=null;}
 }
 function pauseFinish(){if(finishTimer===null)return;finishRemaining=Math.max(0,finishRemaining-(performance.now()-finishStartedAt));clearFinish(false);}
 let finishFramePending=false;
 function drawFinishFrame(){
  if(finishFramePending||finishTimer===null||!ui.finishVisual||hidden||closed)return;
  finishFramePending=true;requestFrame(()=>{
   finishFramePending=false;
   if(finishTimer===null||!ui.finishVisual||hidden||closed)return;
   ui.finishVisual.elapsed=Math.min(finishDuration(),finishDuration()-finishRemaining+performance.now()-finishStartedAt);
   draw();drawFinishFrame();
  });
 }
 function finish(action='finish'){
  if(session.snapshot().state.phase!=='completing')return;
  clearFinish();session.dispatch({type:action});draw();
 }
 function scheduleFinish(){
  clearFinish(false);const snapshot=session.snapshot();
  if(snapshot.state.phase!=='completing')return;
  if(snapshot.preferences.reducedMotion){finish('skip-animation');return;}
  if(host.manualCompletion)return;
  finishStartedAt=performance.now();finishTimer=setTimeout(finish,finishRemaining);drawFinishFrame();
 }
 function cancel(){if(session.snapshot().state.drag)session.cancelDrag();active=null;ui.drag=null;ui.pressed=null;traySettle=null;ui.trayOffset=0;draw();}
 function leave(){cancel();finish('skip-animation');clearFinish();session.dispatch({type:'leave'});view='route';audio?.setScene('route');host.onExit?.(session.snapshot().exit);draw();}
 function enterLevel(id){cancel();clearFinish();levelId=id;level=getStarChartLevel(id);session=makeSession(id);view='play';loadImage(`net-${id.toLowerCase()}`);audio?.setPreferences(session.snapshot().preferences);audio?.setScene('play');draw();}
 async function reveal(){
  const requestSession=session,result=requestSession.dispatch({type:'hint-reveal'}),key=requestSession.snapshot().hintGate?.key,targetId=key?.split('|step:').at(-1);
  if(['share','ad'].includes(result.reason)&&typeof host.requestHintGate==='function'){
   try{const confirmed=await host.requestHintGate(result.reason,{shareCard:{title:'拼合星图',text:'一起拼回这段旅途。',includesAnswer:false}});if(closed)return;const rewarded=requestSession.receiveHintReward({key,gate:result.reason,confirmed:!!confirmed});if(rewarded.ok&&confirmed&&session===requestSession&&view==='play'&&requestSession.snapshot().state.hint?.target===targetId)requestSession.dispatch({type:'hint-reveal'});}catch{if(!closed)requestSession.receiveHintReward({key,gate:result.reason,status:'failed'});}draw();
  }
 }
 function action(id){
  const hit=painted?.hits.findLast(item=>item.id===id);if(hit?.disabled)return;
  if(id.startsWith('enter-')){enterLevel(id.slice(6));return;}
  if(id==='back'||id==='leave'){leave();return;}
  if(id==='menu'){cancel();session.dispatch({type:'open',overlay:'menu'});draw();return;}
  if(id==='reference'){cancel();session.dispatch({type:'open',overlay:'reference'});draw();return;}
  if(id==='guide'){session.dispatch({type:'open',overlay:'guide',page:1});draw();return;}
  if(id==='continue'||id==='close'){session.dispatch({type:'close'});draw();return;}
  if(id==='restart'){clearFinish();session.dispatch({type:'restart'});audio?.play('ui');draw();return;}
  if(id==='undo'||id==='rotate'||id==='hint'||id==='hint-next'||id==='hint-hide'||id==='teaching-hide'||id==='retry'||id==='restore-old'){const result=session.dispatch({type:id});if(result.ok&&['undo','rotate','hint'].includes(id))audio?.play(id==='hint'?'hint':'rotate');draw();return;}
  if(id==='teaching-skip'){session.dispatch({type:'teaching-hide',skip:true});draw();return;}
  if(id==='hint-reveal'){void reveal();draw();return;}
  if(id==='skip-animation'){finish('skip-animation');return;}
  if(id.startsWith('preference-')){const key=id.slice(11);session.dispatch({type:'preference',key,value:!session.snapshot().preferences[key]});audio?.setPreferences(session.snapshot().preferences);draw();return;}
  if(id.startsWith('guide-page-')){session.dispatch({type:'guide-page',page:Number(id.slice(11))});draw();return;}
 }
 function beginPiece(pointer,p){
  const id=pointer.pieceId,slotIndex=painted.drawnPieces.findLast(piece=>piece.id===id&&piece.zone==='tray')?.slot??0,slot=painted.layout.slots[slotIndex];
  session.dispatch({type:'lift',id});pointer.mode='piece';pointer.grab={x:(pointer.start.x-slot.center.x)/slot.unit,y:(pointer.start.y-slot.center.y)/slot.unit};ui.drag={id,center:{x:p.x-pointer.grab.x*painted.layout.cell,y:p.y-pointer.grab.y*painted.layout.cell}};movePiece(pointer,p);
 }
 function boardFrame(){const b=painted.layout.board;return {x:b.x,y:b.y,width:b.w,height:b.h};}
 function movePiece(pointer,p){pointer.last=p;if(!ui.drag)return;ui.drag.center={x:p.x-pointer.grab.x*painted.layout.cell,y:p.y-pointer.grab.y*painted.layout.cell};session.previewDrag(ui.drag.center,boardFrame());}
 function endPiece(pointer,p){
  movePiece(pointer,p);const {id,center}=ui.drag,result=session.dropDrag(center,boardFrame());
  active=null;ui.drag=null;ui.pressed=null;audio?.play(result.ok?'drop':'reject');
  if(result.complete){
   finishRemaining=finishDuration();
   ui.finishVisual={id,from:center,elapsed:0};
   audio?.play('win');
   scheduleFinish();
  }
  draw();
 }
 const listeners={
  TouchStart(event){
   if(hidden||closed||!['play','route'].includes(view)||active)return;const touch=touchOf(event);if(!touch)return;
   if(traySettle){traySettle=null;ui.trayOffset=0;draw();}
   audio?.activate();const p=point(touch),hit=hitAt(p);if(!hit)return;
   if(hit.kind==='piece'&&!hit.disabled){active={mode:'pending-piece',id:touch.identifier,pieceId:hit.pieceId,start:p,last:p};return;}
   if(hit.id==='tray-swipe'){active={mode:'pending-tray',id:touch.identifier,start:p,last:p};return;}
   if(hit.id==='guide-swipe'){active={mode:'guide',id:touch.identifier,start:p,last:p};return;}
   if(hit.id.startsWith('fixed-')){active={mode:'fixed',id:touch.identifier,pieceId:hit.id.slice(6),start:p};return;}
   active={mode:'control',id:touch.identifier,start:p,last:p,control:hit,moved:false};ui.pressed=hit.disabled?null:hit.id;draw();
  },
  TouchMove(event){
   if(hidden||!active)return;const touch=touchOf(event,active.id);if(!touch)return;const p=point(touch),dx=p.x-active.start.x,dy=p.y-active.start.y;active.last=p;
   if((active.mode==='pending-piece'||active.mode==='pending-tray')&&Math.hypot(dx,dy)>=8){
    active.moved=true;
    const canPage=painted.view.pageCount>1;
    if(!canPage&&active.mode==='pending-piece'){
     if(dy>-8)return;
     beginPiece(active,p);
    }else if(canPage&&Math.abs(dx)>Math.abs(dy))active.mode='tray';
    else if(active.mode==='pending-piece'&&dy<0)beginPiece(active,p);
    else active.mode='idle';
   }
   if(active.mode==='tray'){moveTray(dx);drawTrayFrame();return;}
   if(active.mode==='piece')movePiece(active,p);
   else if(active.mode==='control'){active.moved ||=Math.hypot(dx,dy)>8;if(active.moved)ui.pressed=null;}
   draw();
  },
  TouchEnd(event){
   if(hidden||!active)return;const touch=touchOf(event,active.id,true);if(!touch)return;const p=point(touch),current=active,dx=p.x-current.start.x,dy=p.y-current.start.y;
   if(current.mode==='piece'){endPiece(current,p);return;}
   active=null;ui.pressed=null;
   if(current.mode==='control'){const latest=hitAt(p);if(!current.moved&&latest?.id===current.control.id)action(latest.id);else draw();return;}
   if(current.mode==='pending-piece'){if(!current.moved)session.dispatch({type:'select',id:current.pieceId});draw();return;}
   if(current.mode==='fixed'){session.dispatch({type:'select',id:current.pieceId});draw();return;}
   if(current.mode==='tray'){releaseTray(dx,dy);return;}
   if(current.mode==='guide'&&Math.abs(dx)>=30&&Math.abs(dx)>Math.abs(dy))session.dispatch({type:'guide-page',page:Math.max(1,Math.min(5,(session.snapshot().state.guidePage??1)+(dx<0?1:-1)))});
   draw();
  },
  TouchCancel(){cancel();},
  Hide(){hidden=true;audio?.setHidden(true);pauseFinish();cancel();session.suspend();},
  Show(){hidden=false;audio?.setHidden(false);resize();scheduleFinish();},
  WindowResize(){cancel();resize();},
 };
 function resize(){
  const info=wx.getWindowInfo?.()??wx.getSystemInfoSync(),width=info.windowWidth,height=info.windowHeight,safeBottom=Math.max(0,height-(info.safeArea?.bottom??height)),ratio=Math.min(3,info.pixelRatio||1);let capsule;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{}
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);c.setTransform(ratio,0,0,ratio,0,0);frame={width,height,pixelRatio:ratio,safeBottom,capsuleCenter:Number.isFinite(capsule?.top)?(capsule.top+capsule.bottom)/2:32,capsuleLeft:Number.isFinite(capsule?.left)?capsule.left:width-80};loadGuides();draw();
 }
 function loadImage(id){if(assets.has(id))return;const spec=STAR_CHART_ART[id],image=wx.createImage?.()??canvas.createImage?.();if(!image)return;image.onload=()=>{assets.set(id,image);draw();};image.onerror=()=>{};image.src=spec.target;}
 function loadGuides(){if(!frame)return;const profile=frame.width<350||frame.height<700?320:390;for(let page=1;page<=5;page++)loadImage(`guide-0${page}-${profile}`);}
 for(const [name,listener]of Object.entries(listeners))wx['on'+name]?.(listener);
 for(const [id,spec]of Object.entries(STAR_CHART_ART))if(!spec.kind)loadImage(id);loadImage(`net-${levelId.toLowerCase()}`);
 for(const [id,key] of [['journal','fontFamily'],['count-font','countFontFamily']]){
  try{const family=wx.loadFont?.(STAR_CHART_ART[id].target);if(typeof family==='string'&&family)assets.set(key,family);}catch{}
 }
 resize();audio?.setPreferences(session.snapshot().preferences);audio?.setScene('play');if(session.snapshot().state.phase==='completing')scheduleFinish();
 return {state:()=>({view,currentGame:{id:levelId},session:session.snapshot(),ui:{pressed:ui.pressed,drag:ui.drag,trayOffset:ui.trayOffset,panel:session.snapshot().state.overlay,guidePage:session.snapshot().state.guidePage},painted,frame}),receiveReceipt(receipt){const result=session.receiveReceipt(receipt);draw();return result;},advanceTime(ms){
  if(session.snapshot().state.phase!=='completing')return;
  pauseFinish();finishRemaining=Math.max(0,finishRemaining-ms);
  if(!finishRemaining){finish();return;}
  if(ui.finishVisual)ui.finishVisual.elapsed=finishDuration()-finishRemaining;
  scheduleFinish();draw();
 },destroy(){closed=true;clearFinish();cancel();session.flush();audio?.destroy();for(const [name,listener]of Object.entries(listeners))wx['off'+name]?.(listener);}};
}
module.exports={createPreview};
