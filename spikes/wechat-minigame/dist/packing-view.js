// Generated from demo/packing-view.js by build.mjs. Do not edit.
const {createPlushPainter}=require('./packing-plush.js');
const {orient,occupied}=require('./core.js');
const {PACKING_DRAWING_SPECS}=require('./packing-art.js');
const {layout,boardGeometry,pocketGeometry,render,clearPackingDrawingCache}=require('./packing-draw.js');

// Physical CSS pixels own the production composition; the existing controller
// still uses its 390-wide game space. Both drawing and hit tests use this map.
function packingViewport(viewport={},hangar=false) {
 const scale=viewport.scale||1,offsetX=viewport.offsetX||0,offsetY=viewport.offsetY||0;
 const width=viewport.width||390,height=viewport.height||844;
 const native=viewport.navigation;
 const fallbackCenter=hangar?Math.max(height/width<2?35:42,(viewport.insetTop||0)+22):Math.max(24,viewport.insetTop||0)+22;
 let navCenterY=native?.center??fallbackCenter;
 let safeTop=Math.max(native?.top??0,navCenterY-22);
 const capsuleLeft=viewport.navigation?.right;
 if(Number.isFinite(capsuleLeft)&&112+12>capsuleLeft){safeTop=Math.max(safeTop,navCenterY+(native.height??32)/2)+8;navCenterY=safeTop+22;}
 const n=viewport.navigation,capsuleReserved=n&&Number.isFinite(n.right)?{x:n.right,y:n.center-(n.height??32)/2,w:Math.max(0,width-(viewport.insetRight??0)-n.right),h:n.height??32}:null;
 return {width,height,safeTop,navCenterY,safeBottom:Math.max(viewport.insetBottom||0,16),capsuleReserved,scale,offsetX,offsetY};
}
const originalSlots=new WeakMap();
function slotsFor(level){
 let slots=originalSlots.get(level);
 if(!slots){slots=level.pieces.filter(p=>!p.locked).map((p,i)=>({id:p.id,page:Math.floor(i/3)+1,slot:i%3}));originalSlots.set(level,slots);}
 return slots;
}
function toLogical(box,v){return {...box,x:(box.x-v.offsetX)/v.scale,y:(box.y-v.offsetY)/v.scale,w:box.w/v.scale,h:box.h/v.scale,...(box.u!==undefined?{u:box.u/v.scale}:{}),...(box.cell!==undefined?{u:box.cell/v.scale,cell:box.cell/v.scale}:{})};}
function recordFor(level,a){
 return {level,state:a,slots:slotsFor(level),placed:Object.fromEntries(level.pieces.filter(p=>a.placements[p.id]).map(p=>[p.id,occupied(p,a.placements[p.id])])),waiting:level.pieces.filter(p=>!p.locked&&!a.placements[p.id]).map(p=>({id:p.id,cells:orient(p.cells,a.rotations[p.id])}))};
}
function packingLayout(level,a,viewport={},page=0,hangar=false){
 const v=packingViewport(viewport,hangar),L=layout(v,hangar),r={level,slots:slotsFor(level)};
 const {board}=boardGeometry(level,L,{},PACKING_DRAWING_SPECS),pocket=pocketGeometry(r,L,page+1);
 const pieces=level.pieces.map(p=>{
  const pose=a.placements[p.id],rotation=pose?.r??a.rotations[p.id]??0,cells=orient(p.cells,rotation);
  const cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1,slot=r.slots.find(s=>s.id===p.id);
  const b=pocket.slotRects?.[slot?.slot]??{x:pocket.slotArea.x+(slot?.slot??0)*pocket.slotW,y:pocket.slotArea.y,w:pocket.slotW,h:pocket.slotArea.h};
  const u=pocket.pocketUnit,tray=toLogical({x:b.x+(b.w-cw*u)/2,y:b.y+(b.h-ch*u)/2,w:cw*u,h:ch*u,u},v);
  const view=pose?toLogical({x:board.x+pose.x*board.cell,y:board.y+pose.y*board.cell,w:cw*board.cell,h:ch*board.cell,u:board.cell},v):tray;
  return {...p,oriented:cells,r:rotation,tray,view,placed:!!pose,visible:!!pose||slot?.page===pocket.page,originalPage:slot?slot.page-1:null,originalSlot:slot?.slot??null};
 });
 return {board:toLogical(board,v),pieces,trayBounds:toLogical(L.pocket,v),trayInterior:toLogical(pocket.slotArea,v),boardAreaTop:(L.ship.y-v.offsetY)/v.scale,boardAreaBottom:(L.ship.y+L.ship.h-v.offsetY)/v.scale,page:pocket.page-1,pages:pocket.pages};
}
function hintGhost(guidance,revision){
 if(!guidance||guidance.revision!==revision||guidance.valid===false)return null;
 const target=guidance.target;
 return target?.type==='placement'?{...target,valid:target.valid!==false}:null;
}
function phaseFor(ui){
 if(ui.mode!=='launch')return {phase:'playing',progress:0};
 const clock=(ui.launchTime||0)*1500/2400;
 if(clock<100)return {phase:'complete',progress:0};
 if(clock<760)return {phase:'closing',progress:Math.min(1,(clock-100)/460)};
 return {phase:'departing',progress:ui.reduced?1:Math.min(1,(clock-760)/680)};
}
function actionFor(control,modal){
 const {id}=control;
 if(id.startsWith('turn-'))return `turn-cabin:${id.slice(5)}`;
 if(id.startsWith('hold-'))return `hold:${id.slice(5)}`;
 if(id==='rotate-near')return 'rotate';
 if(id==='back')return 'chapter';
 if(id==='page-prev'||id==='page-next')return `packing-${id}`;
 if(id==='skip'||id==='packing-return')return 'result';
 if(id==='modal-close')return modal==='restart'?'packing-restart-cancel':'close';
 if(id.startsWith('modal-save-'))return id.replace('modal-save-','packing-save-');
 if(modal==='restart'&&id==='modal-0')return 'packing-restart-cancel';
 if(modal==='restart'&&id==='modal-1')return 'restart';
 return id;
}
function createPackingView({context,art,viewport,font=()=>'"Packing Journal"',displayFont=font,createSurface}){
 let ctx=context,metrics=null,cached=null;
 const plushPainter=createPlushPainter({createSurface,pixelRatio:()=>viewport().pixelRatio??1});
 const clear=()=>{metrics=null;cached=null;plushPainter.clear();clearPackingDrawingCache();};
 function draw(ui){
  const p=ui.packing??{},v=packingViewport(viewport(),p.hangar),a=ui.a,level=ui.level;
  // A revision belongs to a unique edit, including undo. No history copies or
  // solver calls occur here, and immutable cell projections are reused per frame.
  if(!cached||cached.level!==level||cached.attempt!==a||cached.revision!==p.revision){cached={level,attempt:a,revision:p.revision,record:recordFor(level,a)};}
  const guidance=p.guidance??null,cp=p.cabinPreview,rotation=p.rotationActions?.[ui.selected];
  const rotationGhost=!ui.drag&&rotation?.allowed===false&&rotation.pose?{id:ui.selected,pose:rotation.pose,valid:false}:null;
  const modal=ui.modal==='restart-confirm'?'restart':['packing-inspect','packing-save-exit'].includes(ui.modal)?ui.modal:null;
  const drag=ui.drag?(ui.drag.display??ui.drag):null,selectedPiece=level.pieces.find(piece=>piece.id===ui.selected);
  const currentPage=(p.page??0)+1,pageHasWaiting=cached.record.waiting.some(piece=>cached.record.slots.some(slot=>slot.id===piece.id&&slot.page===currentPage));
  const selectionNote=selectedPiece?.heavy?'重型伙伴可移动，不能单独旋转':selectedPiece?.locked?'固定伙伴随船舱转动':rotation?.allowed===false?rotation.text:undefined;
  const pageNote=!pageHasWaiting&&cached.record.waiting.length?'本页已登船，其他页仍有伙伴':undefined;
  const record={...cached.record,revision:p.revision,context:p.context,globalNo:p.context?.globalNo,rotationActions:p.rotationActions??{},cabinActions:ui.cabinStatuses,
   motion:ui.cabinMotion?{before:ui.cabinMotion.before,groups:ui.cabinMotion.groups,progress:1-(1-Math.min(1,ui.cabinMotion.elapsed/ui.cabinMotion.duration))**3}:null,
    notice:typeof p.notice==='string'?p.notice:p.notice?.text,
   saveStatus:ui.saveWarning&&!p.completion?{text:'进度未保存 · 请勿关闭'}:null,
   preview:cp?.placements?{placed:Object.fromEntries(level.pieces.filter(piece=>cp.placements[piece.id]).map(piece=>[piece.id,occupied(piece,cp.placements[piece.id])]))}:null,
   blocked:cp?.blocked??ui.notice?.rejection?.blocked,
   rejection:ui.preview?.feedback??cp?.rejection??ui.notice?.rejection??(rotationGhost?{text:rotation.text,conflictCells:rotation.conflictCells}:null),
   ghost:ui.preview?{id:ui.preview.id,pose:ui.preview.pose,valid:ui.preview.valid}:rotationGhost??hintGhost(guidance,p.revision)};
  const targetSlot=guidance?.target?.id&&!a.placements[guidance.target.id]?cached.record.slots.find(slot=>slot.id===guidance.target.id):null;
  const guidanceText=targetSlot&&targetSlot.page!==currentPage?`第${targetSlot.page}页：${guidance.text}`:guidance?.text;
  const completion=p.completion,completionText=completion?(completion.checkpointSaved?
   '满载盘面已保存\n'+(completion.failed?'成果待登记':'成果待登记 · 正在保存'):
   completion.failed?'本次打开期间暂留\n成果未保存':'正在保存成果'):null;
  const mode={hangar:p.hangar,selectedId:ui.selected,page:(p.page??0)+1,guidance,modal,completion,...phaseFor(ui),busy:!!ui.cabinMotion||!!p.savingCompletion,dragging:!!drag,placementPreview:!!ui.preview||!!rotationGhost,
   drag:drag?{...drag,x:drag.x*v.scale+v.offsetX,y:drag.y*v.scale+v.offsetY}:null,preview:!!cp,
   note:completionText??ui.preview?.feedback?.text??cp?.rejection?.text??ui.notice?.text??(guidance?.expanded&&guidance.revision===p.revision?guidanceText:undefined)??selectionNote??pageNote};
  ctx.save();ctx.translate(-v.offsetX/v.scale,-v.offsetY/v.scale);ctx.scale(1/v.scale,1/v.scale);
  metrics=render(ctx,{...v,record,mode,paintBody:plushPainter.paint,images:art,manifest:PACKING_DRAWING_SPECS,ambientTime:ui.mode==='play'&&!ui.reduced&&!ui.modal?(ui.ambientTime??ui.time??0):null,font:font(),displayFont:displayFont(),now:ui.time??0});ctx.restore();
  if(ui.modal==='menu'){
   for(const c of metrics.controls)c.obscured=true;
   return [];
  }
  return metrics.controls.filter(c=>!c.obscured).map(c=>({...toLogical(c,v),disabled:!c.enabled,action:actionFor(c,modal),label:c.label||({back:p.context?.returnMode==='home'?'返回大厅':'返回航线',menu:'局内菜单','rotate-near':'旋转伙伴','page-prev':'上一页','page-next':'下一页'}[c.id]??c.id)}));
 }
 return {draw,clear,setContext(next){ctx=next;clear();},getMetrics:()=>metrics};
}

module.exports={packingViewport,packingLayout,createPackingView};
