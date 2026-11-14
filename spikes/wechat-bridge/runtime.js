const {createSessionStore}=require('./session.js');
const {render,inside}=require('./presentation.js');
const {surfacePoint,dragPose,turnGrip,pair,pairDelta,advanceSpin,magneticCell,contains,clamp}=require('./geometry.js');
const SAVE='packabunchas.wechat.bridge-preview.v1';
const now=()=>performance.now();
async function createPreview(wx,canvas,{levelId='bridge:04',audio:injectedAudio=null,loadLevel:injectedLoad=null}={}){
 const c=canvas.getContext('2d'),storage={getItem:key=>wx.getStorageSync(key)||null,setItem:(key,value)=>wx.setStorageSync(key,value)};
 const loadLevel=injectedLoad??(async id=>{const {createBridge}=require('./dist/phase-one/bridge.js'),{getBridgeLevel}=require('./dist/phase-one/bridge-levels.js');return createBridge(getBridgeLevel(id));});
 const audio=injectedAudio??require('./dist/audio.js').createGameAudio({createAudio:()=>wx.createInnerAudioContext(),createContext:()=>wx.createWebAudioContext(),resolve:file=>'assets/audio/'+file,now,onError:()=>{}});
 let game=await loadLevel(levelId),store=makeStore(game),frame,painted,active=null,hidden=false,closed=false,entering=false,trialFrame=null,lastTrialTick=0;
 const assets=new Map(),ui={screen:'play',panel:null,guidePage:0,cut:0,view:0,pressed:null,drag:null,candidate:null,bounce:null,notice:null,trial:null};
 function makeStore(levelGame){const id=levelGame.level.id,key=`${SAVE}.${id}`;return createSessionStore({game:levelGame,storage,key,hintKey:`${SAVE}.hints.${id}`,completionKey:`${SAVE}.complete.${id}`,now});}
 function snapshot(){const base=store.snapshot();return {...base,notice:ui.notice??base.notice};}
 function draw(){if(closed||hidden||!frame)return;painted=render(c,frame,game,snapshot(),ui,assets);}
 function resize(){
  cancel();const info=wx.getWindowInfo?.()??wx.getSystemInfoSync(),{windowWidth:width,windowHeight:height,safeArea}=info;let capsule;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{}
  const capsuleCenter=Number.isFinite(capsule?.top)&&Number.isFinite(capsule?.bottom)?(capsule.top+capsule.bottom)/2:32,safeBottom=Math.max(0,height-(safeArea?.bottom??height)),ratio=Math.min(3,info.pixelRatio||1);
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);c.setTransform(ratio,0,0,ratio,0,0);
  frame={width,height,ratio,scale:1,x:0,y:0,safeBottom,capsuleCenter,capsuleLeft:Number.isFinite(capsule?.left)?capsule.left:width-80,capsuleBottom:Number.isFinite(capsule?.bottom)?capsule.bottom:capsuleCenter+16};loadGuides();draw();
 }
 function loadImage(key,path){const image=wx.createImage?.()??canvas.createImage?.();if(!image)return;image.onload=()=>{assets.set(key,image);draw();};image.src=path;}
 function loadGuides(){if(!frame)return;const size=frame.width<350||frame.height<700?320:390;for(let index=1;index<=3;index++)loadImage(`guide-0${index}-${size}`,`assets/guide-0${index}-${size}.png`);}
 function stopTrialFrame(){if(trialFrame===null)return;try{if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(trialFrame);else clearTimeout(trialFrame);}catch{}trialFrame=null;}
 function tickTrial(ms,schedule=true){
  if(!ui.trial)return;ui.trial.elapsed=Math.min(ui.trial.duration,ui.trial.elapsed+Math.max(0,ms));ui.cut=ui.trial.elapsed<900?1:2;
  if(ui.trial.elapsed>=ui.trial.duration){const complete=ui.trial.complete,previousCut=ui.trial.previousCut;ui.trial=null;ui.cut=previousCut;stopTrialFrame();if(complete)audio.play('full');draw();return;}
  draw();if(schedule)scheduleTrial();
 }
 function scheduleTrial(){
  if(trialFrame!==null||!ui.trial||hidden||closed)return;const callback=time=>{trialFrame=null;const delta=lastTrialTick?Math.min(50,time-lastTrialTick):16;lastTrialTick=time;tickTrial(delta);};lastTrialTick=0;
  trialFrame=typeof requestAnimationFrame==='function'?requestAnimationFrame(callback):setTimeout(()=>callback(performance.now()),16);
 }
 function point(touch){return {x:((touch.clientX??touch.x??touch.pageX)-frame.x)/frame.scale,y:((touch.clientY??touch.y??touch.pageY)-frame.y)/frame.scale};}
 function touchOf(event,id,end=false){const matches=touch=>id===undefined||touch.identifier===id;return Array.from(event.changedTouches??[]).find(matches)??(end?undefined:Array.from(event.touches??[]).find(matches));}
 function hitAt(p){return painted?.hits.findLast(hit=>inside(p,hit));}
 function surfaceAt(p){return painted?.surfaces.findLast(face=>contains(p,face.points));}
 function setObservation(p){const track=painted.layout.observe.track;ui.cut=clamp((p.x-track.x)/track.w*2,0,2);draw();}
 function beginPiece(id,face,p,pointerId){
  if(ui.trial||game.complete(store.snapshot().session.state))return;store.dispatch({type:'select',id});const state=store.snapshot().session.state,pose=state.poses[id],cells=game.ORIENTATIONS[id][state.turns[id]];
  const grip=face?surfacePoint(p,face).map((n,i)=>n-(face.location==='world'&&pose?[pose.x,pose.y,pose.z][i]:0)):[0,1,2].map(i=>(Math.max(...cells.map(cell=>cell[i]))+1)/2);
  ui.drag={id,pointerId,origin:pose?{...pose}:null,originTurn:state.turns[id],grab:grip,z:pose?.z??store.snapshot().layer,start:p,last:p,time:now(),moved:false,rotated:false,axis:face?.axis??'Z',direction:face?.direction??1,spin:null,carry:0,cell:null,pickup:{y:p.y,u:face?.grid.u??(painted.layout.compact?14:20)}};
  active={mode:'piece',id:pointerId,start:p,last:p,secondary:null,dual:null};ui.notice=null;movePiece(p);draw();
 }
 function movePiece(p){
  const drag=ui.drag;if(!drag)return;drag.last=p;if(Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>7)drag.moved=true;
  const board=painted.layout.board,blocked=inside(p,painted.layout.observe.touch)||painted.layout.layers.some(layer=>inside(p,layer.touch));
  if(inside(p,board)&&!blocked){const pose=dragPose(p,drag.grab,drag.z,painted.layout.grid,ui.view,false),cell=magneticCell(pose,drag.cell);drag.cell=cell;ui.candidate=store.candidate(drag.id,{x:cell.x,y:cell.y,z:drag.z});}
  else{drag.cell=null;ui.candidate=null;}
 }
 function turnHeld(axis,direction=1){
  const drag=ui.drag;if(!drag)return;const cells=game.ORIENTATIONS[drag.id][store.snapshot().session.state.turns[drag.id]];drag.grab=turnGrip(drag.grab,cells,axis,direction);const result=store.dispatch({type:'rotate',id:drag.id,axis,direction});if(result.ok){drag.rotated=true;audio.play('rotate');movePiece(drag.last);}draw();
 }
 function processPair(){
  const drag=ui.drag,second=active?.secondary;if(!drag||!second)return;const current=pair(drag.last,second.point),delta=pairDelta(active.dual??current,current,drag.spin?.axis);if(delta){drag.carry+=delta.degrees;const dead=delta.axis==='Z'?1.5:3;if(Math.abs(drag.carry)>dead){const applied=drag.carry-Math.sign(drag.carry)*dead;drag.carry=Math.sign(drag.carry)*dead;const next=advanceSpin(drag.spin,delta.axis,applied);drag.spin=next.spin;if(next.turn)turnHeld(delta.axis,next.turn);}if(Math.abs(delta.degrees)>.001){second.moved=true;drag.moved=true;}}active.dual=current;movePiece(drag.last);draw();
 }
 function cancel(){active=null;stopTrialFrame();if(ui.trial)ui.cut=ui.trial.previousCut;ui.trial=null;ui.drag=ui.candidate=ui.bounce=null;ui.pressed=null;ui.notice=null;draw();}
 async function enterLevel(id){if(entering)return;entering=true;try{game=await loadLevel(id);store=makeStore(game);active=null;stopTrialFrame();Object.assign(ui,{screen:'play',panel:null,guidePage:0,cut:0,view:0,pressed:null,drag:null,candidate:null,bounce:null,notice:null,teachDismissed:false,trial:null});audio.setScene('play');draw();}finally{entering=false;}}
 function action(id){
  if(ui.trial)return;
  const hit=painted.hits.findLast(item=>item.id===id);if(hit?.disabled)return;
  if(id.startsWith('enter-bridge:')){void enterLevel(id.slice(6));return;}
  ui.notice=null;
  if(id==='back'||id==='exit'){cancel();store.flush();ui.screen='route';draw();return;}
  if(id==='menu'){cancel();ui.panel='menu';draw();return;}
  if(id==='rules'){ui.panel='guide';ui.guidePage=0;draw();return;}
  if(id==='continue'||id==='guide-close'){ui.panel=null;draw();return;}
  if(id.startsWith('toggle-')){const key=id==='toggle-motion'?'reducedMotion':id.slice(7),value=!store.snapshot().preferences[key];store.dispatch({type:'preference',key,value});audio.setPreferences(store.snapshot().preferences);draw();return;}
  if(id==='reset'){store.dispatch({type:'reset'});ui.panel=null;ui.cut=0;ui.view=0;audio.play('ui');draw();return;}
  if(id==='layer-down'||id==='layer-up'){const value=id==='layer-up'?1:0;store.dispatch({type:'layer',value});if(ui.drag){ui.drag.z=value;movePiece(ui.drag.last);}draw();return;}
  if(id==='undo'){store.dispatch({type:'undo'});audio.play('rotate');draw();return;}
  if(id==='trial'){
   const result=store.dispatch({type:'trial'});
   if(!store.snapshot().preferences.reducedMotion&&!result.unchanged){ui.trial={elapsed:0,duration:2000,complete:result.complete,report:store.snapshot().session.state.report,previousCut:ui.cut};ui.cut=1;scheduleTrial();}
   else audio.play(result.complete?'full':'ui');
   draw();return;
  }
  if(id==='hint'){store.dispatch({type:'hint'});audio.play('hint');draw();return;}
  if(id==='hint-close'){store.closeHint();draw();return;}
  if(id==='hint-more'){const current=store.snapshot().hint;if(current?.offer)store.resolveHintOffer(false);else store.hintMore();draw();return;}
  if(id==='straighten'){store.dispatch({type:'straighten',id:store.snapshot().selected});audio.play('rotate');draw();return;}
  if(id==='clear-teach'){ui.teachDismissed=true;draw();return;}
  if(id==='clear-selection'){store.dispatch({type:'clear-selection'});draw();return;}
 }
 const listeners={
  TouchStart(event){
   if(hidden||ui.trial)return;const touch=touchOf(event);if(!touch)return;audio.activate();const p=point(touch);
   if(active?.mode==='piece'&&active.id!==touch.identifier){if(active.secondary)return;active.secondary={id:touch.identifier,start:p,point:p,time:now(),moved:false};active.dual=pair(ui.drag.last,p);return;}
   if(active)return;const hit=hitAt(p),face=!ui.panel?surfaceAt(p):null;
   if(hit?.id==='observe'){active={mode:'observe',id:touch.identifier};setObservation(p);return;}
   if(face){beginPiece(face.id,face,p,touch.identifier);return;}
   if(hit?.id?.startsWith('piece-')){beginPiece(hit.id.slice(6),null,p,touch.identifier);return;}
   if(hit){active={mode:hit.id==='guide-swipe'?'guide':'control',id:touch.identifier,start:p,last:p,control:hit,moved:false};ui.pressed=hit.disabled?null:hit.id;draw();return;}
   if(!ui.panel&&inside(p,painted.layout.board)){active={mode:'orbit',id:touch.identifier,start:p,last:p,moved:false};return;}
  },
  TouchMove(event){
   if(hidden||!active)return;const touch=active.secondary?Array.from(event.changedTouches??[]).find(item=>item.identifier===active.id||item.identifier===active.secondary.id):touchOf(event,active.id);if(!touch)return;const p=point(touch);
   if(active.secondary&&touch.identifier===active.secondary.id){active.secondary.point=p;if(Math.hypot(p.x-active.secondary.start.x,p.y-active.secondary.start.y)>7)active.secondary.moved=true;processPair();return;}
   if(touch.identifier!==active.id)return;
   if(active.mode==='orbit'){const dx=p.x-active.last.x;active.last=p;ui.view=(ui.view+dx*.5+360)%360;active.moved ||=Math.abs(dx)>1;draw();return;}
   active.last=p;
   if(active.mode==='control'){active.moved ||=Math.hypot(p.x-active.start.x,p.y-active.start.y)>8;if(active.moved)ui.pressed=null;draw();return;}
   if(active.mode==='observe'){setObservation(p);return;}
   if(active.mode==='guide'){draw();return;}
   if(active.mode==='piece'){ui.drag.last=p;if(active.secondary)processPair();else movePiece(p);draw();}
  },
  TouchEnd(event){
   if(hidden||!active)return;
   if(active.secondary){const changed=Array.from(event.changedTouches??[]).find(touch=>touch.identifier===active.secondary.id);if(changed){const second=active.secondary;if(!second.moved&&now()-second.time<350)turnHeld(ui.drag.axis,1);active.secondary=null;active.dual=null;ui.drag.spin=null;ui.drag.carry=0;draw();return;}}
   const touch=touchOf(event,active.id,true);if(!touch)return;const p=point(touch),current=active;
   if(current.mode==='control'){const latest=hitAt(p);active=null;ui.pressed=null;if(!current.moved&&latest?.id===current.control.id)action(latest.id);else draw();return;}
   if(current.mode==='observe'){active=null;ui.cut=Math.round(ui.cut);store.dispatch({type:'observe',value:['overall','upper','lower'][ui.cut]});draw();return;}
   if(current.mode==='guide'){active=null;const dx=p.x-current.start.x,dy=p.y-current.start.y;if(Math.abs(dx)>=30&&Math.abs(dx)>Math.abs(dy))ui.guidePage=Math.max(0,Math.min(2,ui.guidePage+(dx<0?1:-1)));draw();return;}
   if(current.mode==='orbit'){active=null;ui.view=Math.round(ui.view/90)*90%360;draw();return;}
   if(current.mode==='piece'){
    const drag=ui.drag;movePiece(p);const tap=!drag.moved&&!drag.rotated&&now()-drag.time<350;
    if(tap){store.dispatch({type:'rotate',id:drag.id,axis:drag.axis,direction:drag.direction});audio.play('rotate');}
    else if(ui.candidate?.valid){store.dispatch({type:'place',id:drag.id,...ui.candidate.pose});audio.play('drop');}
    else if(drag.origin&&inside(p,painted.layout.tray)){store.dispatch({type:'return',id:drag.id});audio.play('drop');}
    else{store.dispatch({type:'clear-selection'});ui.notice=drag.origin?`${drag.id} 已回原位 · 可继续调整`:`${drag.id} 已回槽 · 可换个位置试放`;audio.play('reject');}
    active=null;ui.drag=ui.candidate=null;draw();
   }
  },
  TouchCancel(event){if(active?.secondary&&Array.from(event.changedTouches??[]).some(touch=>touch.identifier===active.secondary.id)){active.secondary=null;active.dual=null;if(ui.drag){ui.drag.spin=null;ui.drag.carry=0;}draw();return;}cancel();},
  Hide(){hidden=true;audio.setHidden(true);ui.panel=null;cancel();store.suspend();},
  Show(){hidden=false;audio.setHidden(false);resize();},
  WindowResize(){resize();},
 };
 for(const [name,listener]of Object.entries(listeners))wx['on'+name]?.(listener);
 for(const [key,file]of [['sky','play-sky.jpg'],['paper','warm-paper.jpg'],['emblem','bridge-emblem.png']])loadImage(key,'assets/'+file);
 for(const id of ['leather-base','leather-tool-disabled','leather-tool-pressed','leather-tool','tool-hint','tool-rotate','tool-undo'])loadImage(id,'assets/finish-components/'+({ 'leather-base':'leather-base.png','leather-tool-disabled':'leather-tool-disabled.png','leather-tool-pressed':'leather-tool-pressed.png','leather-tool':'leather-tool.png','tool-hint':'tool-hint.png','tool-rotate':'tool-rotate.png','tool-undo':'tool-undo.png'}[id]));
 for(const [key,file]of [['bodyFont','bridge-journal.ttf'],['displayFont','bridge-display.ttf']]){try{const family=wx.loadFont?.('assets/'+file);if(typeof family==='string'&&family)assets.set(key,family);}catch{}}
 audio.setPreferences(store.snapshot().preferences);audio.setScene('play');resize();
 return {state:()=>({view:ui.screen,currentGame:{id:game.level.id},session:store.snapshot().session,ui:{...store.snapshot(),panel:ui.panel,guidePage:ui.guidePage,pressed:ui.pressed,drag:ui.drag,candidate:ui.candidate,cut:ui.cut,view:ui.view,trial:ui.trial},painted,frame}),advanceTime:ms=>tickTrial(ms,false),destroy(){closed=true;stopTrialFrame();store.flush();audio.destroy();for(const [name,listener]of Object.entries(listeners))wx['off'+name]?.(listener);}};
}
module.exports={createPreview};
