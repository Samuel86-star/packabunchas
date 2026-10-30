// Generated from demo/linked-hint-ui.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');
const {orient,cabinTurnStatus,cabinsFor}=require('./core.js');
const {cabinControlGeometry}=require('./linked-clutch.js');
const {cellContourCommands}=require('./render.js');
const {replayPath}=require('./canvas-path.js');

const activeLinkedHint=ui=>ui.a.hint??ui.guide?.hint;

// Only the exact promised placement earns “release”; another legal slot does not.
function hintDragState(ui){
 const h=activeLinkedHint(ui),d=ui.drag,p=ui.preview;
 if(!d||!h?.id)return 'idle';
 if(d.id!==h.id)return 'other';
 if(h.type==='place'&&p?.valid&&p.id===h.id&&['x','y','r'].every(k=>p.pose[k]===h.pose[k]))return 'ready';
 return 'aim';
}

// Draw after the tray and dragged companion: neither can erase the destination.
// Solid gold = source, dashed mint + ② = destination; shape also carries meaning.
function paintLinkedHint({rect,text,context:c,paper,label:journalLabel},ui,v){
 const h=activeLinkedHint(ui),p=ui.geometry.pieces.find(p=>p.id===h?.id);
 if(ui.cabinMotion)return;
 const s=v.scale,b=ui.geometry.board,ready=hintDragState(ui)==='ready',mint=ready?'#d7ffed':'#a6ffe5';
 const corners=cabinsFor(ui.level).map((_,i)=>cabinControlGeometry(ui.level,b,s,i));
 const badge=(label,x,y,color,width=19)=>{
  if(paper){
   const w=width/s,left=Math.max(8/s,Math.min(390-8/s-w,x-w/2));
   paper(left,y,w,19/s);journalLabel(label,left+w/2,y+9.5/s,11/s,'#5b402c','center',w-4/s);return;
  }
  const w=width/s;rect(Math.max(8/s,Math.min(390-8/s-w,x-w/2)),y,w,19/s,'#123e49',9/s,color);
  text(label,Math.max((8+width/2)/s,Math.min(390-(8+width/2)/s,x)),y+13/s,11/s,color,750,'center');
 };
 const pieceBadge=(label,cells,x,y,u,color)=>{
  const positions=cells.map(([cx,cy])=>({x:x+(cx+.5)*u,y:y+cy*u+2/s}));
  const touches=pos=>corners.some(c=>Math.abs(pos.x-c.cornerX)<28.5/s&&pos.y<c.turnCenterY+19/s&&pos.y+19/s>c.turnCenterY-19/s);
  const pos=positions.find(pos=>!touches(pos))??{...positions[0]};
  // Prefer another cell of the same partner; a one-cell fallback sits below
  // the disc instead of disguising the rotation icon as a destination badge.
  if(touches(pos))pos.y=Math.max(pos.y,...corners.map(c=>c.turnCenterY+19/s));
  badge(label,pos.x,pos.y,color);
 };
 const contour=(cells,x,y,u,color,dashed,fill=false)=>{
  c.save();
  // Hints paint last so the destination survives dragging. At rest, leave
  // the corner discs readable when a highlighted rider touches the top edge.
  // Reverse winding cuts a hole using ordinary Canvas clip (also on WeChat).
  if(!ui.drag)for(const {cornerX,turnCenterY}of corners){
   const r=19/s;
   c.beginPath();c.rect(0,0,390,v.logicalHeight);
   c.moveTo(cornerX+r,turnCenterY);c.arc(cornerX,turnCenterY,r,0,Math.PI*2,true);c.clip();
  }
  c.translate(x,y);c.beginPath();replayPath(c,cellContourCommands(cells,u));
  if(fill){c.fillStyle='#a6ffe51c';c.fill();}
  c.lineJoin='round';c.lineWidth=5/s;c.strokeStyle='#10343b';c.stroke();
  c.lineWidth=2.5/s;c.strokeStyle=color;c.setLineDash(dashed?[6/s,4/s]:[]);c.stroke();c.restore();
 };
 // A turn points to the corner button. Mint outlines preview its actual riders;
 // only a drag step gets the gold ① source, so riders never look like buttons.
 const turn=h?.status==='ready'&&h.type==='turn'?h.index:!h&&ui.level.lessonKind==='duet'&&ui.guide?.stage==='turn'?0:null;
 if(turn!==null&&ui.level.pieces.filter(p=>p.heavy).length>1&&!ui.drag){
  const carried=cabinTurnStatus(ui.level,ui.a,turn).carried;
  for(const rider of ui.geometry.pieces.filter(p=>p.heavy&&carried.includes(p.id)))contour(rider.oriented,rider.view.x,rider.view.y,rider.view.u,mint,false);
 }
 if(h?.status!=='ready'||!p)return;
 if(ui.drag?.id!==p.id){
  contour(p.oriented,p.view.x,p.view.y,p.view.u,'#ffe3a0',false);
  pieceBadge('①',p.oriented,p.view.x,p.view.y,p.view.u,'#ffe3a0');
 }
 if(h.type==='place'){
  const cells=orient(p.cells,h.pose.r),x=b.x+h.pose.x*b.u,y=b.y+h.pose.y*b.u;
  contour(cells,x,y,b.u,mint,!ready,!ready);
  pieceBadge(ready?'✓':'②',cells,x,y,b.u,mint);
  const center=x+(Math.max(...cells.map(c=>c[0]))+1)*b.u/2;
  // On short screens the machine starts immediately below the hull. Keep
  // the target marker inside its cell instead of obscuring the hint display.
  if(!ui.geometry.ui||ui.geometry.ui.machineTop-b.y-b.h>=28/s)badge(ready?'✓ 松手':'② 放这里',center,b.y+b.h+7/s,mint,66);
 }else if(h.type==='remove'){
  const t=ui.geometry.trayInterior;
  c.save();c.setLineDash([6/s,4/s]);c.lineWidth=2.5/s;c.strokeStyle=mint;
  c.beginPath();roundedRectPath(c,t.x,t.y,t.w,t.h,10/s);c.stroke();c.restore();
  // The machine display already says to return the partner. Keep only the
  // destination number in the gap between nameplates, clear of crew and counts.
  badge('②',t.x+t.w/2,ui.geometry.trayBounds.y+11/s,mint);
 }
}

module.exports={activeLinkedHint,hintDragState,paintLinkedHint};
