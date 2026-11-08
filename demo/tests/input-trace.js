// Opt-in local diagnostics; excluded from the native build and formal saves.
export function installInputTrace({game,canvas,point,renderer}){
 const session=crypto.randomUUID(),pending=[];let timer=null,sending=false,lastMove=0,lastSlot='',count=0;
 const state=()=>{
  const s=game.getState();
  return {level:s.level,mode:s.mode,modal:s.modal,selected:s.selected,drag:s.drag,preview:s.preview,landing:s.landing,undoCount:s.undoCount,notice:s.notice,resources:s.resources,placements:s.pieces.map(p=>({id:p.id,pose:p.placed,r:p.rotation,view:p.view})),viewport:renderer.getViewport(),hidden:document.hidden,focused:document.hasFocus()};
 };
 async function flush(){
  timer=null;if(sending||!pending.length)return;
  sending=true;const events=pending.splice(0,40);
  try{const r=await fetch('http://127.0.0.1:18771/input-trace',{method:'POST',mode:'cors',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({session,events})});if(!r.ok)throw Error('HTTP '+r.status);}
  catch(e){console.warn('[input-trace] receiver unavailable',String(e));}
  finally{sending=false;if(pending.length)timer=setTimeout(flush,250);}
 }
 function record(event,detail={}){
  if(count++>=2000)return;
  try{pending.push({seq:count,ms:Math.round(performance.now()),event,...detail,state:state()});if(!timer&&!sending)timer=setTimeout(flush,250);}catch(e){console.warn('[input-trace] snapshot unavailable',String(e));}
 }
 record('boot',{build:'capture-release-20261030b',userAgent:navigator.userAgent,source:location.search});
 const types=['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture','mousedown','mouseup','click','blur','focus','resize','visibilitychange'];
 for(const type of types){
  window.addEventListener(type,e=>{
   if(type==='pointermove'){
    const s=game.getState(),slot=JSON.stringify(s.preview),now=performance.now();
    if(!s.drag&&!e.buttons)return;
    if(slot===lastSlot&&now-lastMove<50)return;
    lastSlot=slot;lastMove=now;
   }
   const detail={target:e.target?.id??e.target?.nodeName,id:e.pointerId,pointerType:e.pointerType,buttons:e.buttons,button:e.button,trusted:e.isTrusted,point:typeof e.clientX==='number'?point(e):null,capture:e.pointerId!==undefined?canvas.hasPointerCapture(e.pointerId):null};
   record(type+':before',detail);
   // Next task observes the outcome even if a target listener stops bubbling.
   setTimeout(()=>record(type+':after',detail),0);
  },true);
 }
 window.addEventListener('error',e=>record('error',{message:e.message}));
 window.addEventListener('unhandledrejection',e=>record('rejection',{message:String(e.reason)}));
 console.info('[input-trace] enabled',session);
}
