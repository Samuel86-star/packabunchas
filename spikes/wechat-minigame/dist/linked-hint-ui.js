// Generated from demo/linked-hint-ui.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');
const {orient,cabinTurnStatus}=require('./core.js');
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
function paintLinkedHint({rect,text,context:c},ui,v){
 const h=activeLinkedHint(ui),p=ui.geometry.pieces.find(p=>p.id===h?.id);
 if(ui.cabinMotion)return;
 const s=v.scale,b=ui.geometry.board,ready=hintDragState(ui)==='ready',mint=ready?'#d7ffed':'#a6ffe5';
 const badge=(label,x,y,color,width=19)=>{
  const w=width/s;rect(Math.max(8/s,Math.min(390-8/s-w,x-w/2)),y,w,19/s,'#123e49',9/s,color);
  text(label,Math.max((8+width/2)/s,Math.min(390-(8+width/2)/s,x)),y+13/s,11/s,color,750,'center');
 };
 const contour=(cells,x,y,u,color,dashed,fill=false)=>{
  c.save();c.translate(x,y);c.beginPath();replayPath(c,cellContourCommands(cells,u));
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
  const [x,y]=p.oriented[0];badge('①',p.view.x+(x+.5)*p.view.u,p.view.y+y*p.view.u+2/s,'#ffe3a0');
 }
 if(h.type==='place'){
  const cells=orient(p.cells,h.pose.r),x=b.x+h.pose.x*b.u,y=b.y+h.pose.y*b.u;
  contour(cells,x,y,b.u,mint,!ready,!ready);
  const [cx,cy]=cells[0];
  badge(ready?'✓':'②',x+(cx+.5)*b.u,y+cy*b.u+2/s,mint);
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
