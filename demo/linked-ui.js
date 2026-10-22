import {orient,occupied,cabinsFor} from './core.js';
import {cabinBadge,clutchBrackets,cabinControlGeometry,controlIcon} from './linked-clutch.js';

// Logical coordinates throughout. Fixed physical control sizes share the same
// viewport transform as the canvas, pointer input and accessible DOM buttons.
export function linkedLayout(level,a,v){
 const s=v.scale,h=v.logicalHeight,compact=h*s<620,rhythm=compact?.55:Math.min(1,h/844),buttonH=44/s;
 const trayH=Math.min(158,Math.max(100/s,h*.19)),top=164/s;
 const bottom=h-(12+44+16+16)/s-trayH-42*rhythm;
 const u=Math.min(264/level.width,(bottom-top)/level.height);
 const board={x:(390-level.width*u)/2,y:Math.max(top,Math.min(bottom-level.height*u,h*.42-level.height*u/2)),u,w:level.width*u,h:level.height*u,rhythm};
 const tray={x:18,y:board.y+board.h+42*rhythm+16/s,w:354,h:trayH};
 const toolsY=tray.y+tray.h+16/s;
 const waiting=level.pieces.filter(p=>!p.locked),slot=330/waiting.length;
 const pieces=level.pieces.map(p=>{
  const r=a.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
  const unit=Math.min(44,(slot-13)/cw,(tray.h-38/s)/ch),x=30+Math.max(0,waiting.indexOf(p))*slot+(slot-cw*unit)/2,y=tray.y+26/s+(tray.h-30/s-ch*unit)/2;
  const pose=a.placements[p.id],trayPose={x,y,u:unit,w:cw*unit,h:ch*unit};
  return {...p,r,oriented:cells,tray:trayPose,view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:trayPose,placed:!!pose};
 });
 return {board,pieces,boardAreaTop:board.y-16/s,boardAreaBottom:board.y+board.h+20/s,trayBounds:tray,ui:{compact,controlsY:board.y-56/s,toolsY,buttonH,noteY:78/s,celebrationY:Math.max(board.y+board.h+90/s,h*.65)}};
}
export function linkedMessage(ui){
 if(ui.notice?.error)return ui.notice.text;
 if(ui.a.hint?.status==='ready')return ui.a.hint.text;
 if(ui.drag||ui.cabinMotion)return '';
 if(ui.guide?.stage!=='done'&&ui.guide?.text)return ui.guide.text;
 return '';
}
function header({text},ui,v){
 text(`第 ${String(ui.level.id).padStart(2,'0')} 关`,195,48/v.scale,22/v.scale,'#fff1d3',800,'center');
}
function note({rect,text},ui,v){
 const message=linkedMessage(ui);if(!message)return;
 const y=ui.geometry.ui.noteY,s=v.scale;
 rect(14,y-16/s,362,24/s,'#082f3deb',10);
 text(message,195,y,12/s,ui.notice?.error?'#ffcfaa':'#f3f6e8',650,'center',342);
}
function controls({add,rect,text,context},ui,v){
 const s=v.scale,{level,a,geometry:g}=ui,cabins=cabinsFor(level);
 for(const [i]of cabins.entries()){
  const {x,y,w,h,cx}=cabinControlGeometry(level,g.board,s,i),side=cabins.length===1?'船舱':i?'右舱':'左舱',color=i?'#a4eaff':'#ffe4a0';
  const held=a.heldCabin===i,frozen=ui.mode!=='play'||!!ui.cabinMotion;
  text(side,cx,y-5/s,11/s,color,650,'center');
  add({id:i?'turn-cabin-1':'turn-cabin',label:'旋转'+side,visualLabel:'',x,y,w:h,h,kind:'hit-only',disabled:frozen||held,action:'turn-cabin:'+i});
  const focus=id=>ui.a.hint?.button===id||!ui.a.hint&&(ui.guide?.button===id||ui.guide?.buttons?.includes(id));
  const ring=(xx,id,active)=>{
   const size=active?30:28;
   if(focus(id))rect(xx+(44-38)/2/s,y+3/s,38/s,38/s,'#fff0b533',19/s,'#fff0b5');
   rect(xx+(44-size)/2/s,y+(44-size)/2/s,size/s,size/s,active?'#d7bd7d':'#173f49',size/2/s,active?'#fff0bd':color);
  };
  ring(x,i?'turn-cabin-1':'turn-cabin',false);
  controlIcon(context,ui,i,'turn',x+h/2,y+h/2,s);
  if(level.clutch){
   const hx=x+h+6/s;
   add({id:'hold-'+i,label:(held?'解锁':'锁定')+side,visualLabel:'',x:hx,y,w:h,h,kind:'hit-only',disabled:frozen,action:'hold:'+i});
   ring(hx,'hold-'+i,held);
   controlIcon(context,ui,i,'hold',hx+h/2,y+h/2,s);
  }
 }
 if(level.gears){
  const centers=cabins.map((_,i)=>cabinControlGeometry(level,g.board,s,i).cx),y=g.board.y-6/s;
  // The bridge connects both turn controls only while the gear train is engaged.
  if(a.heldCabin===null){rect(centers[0],y,(centers[1]-centers[0]),2/s,'#ffe4a0',1/s);rect(195-4/s,y-3/s,8/s,8/s,'#ffe4a0',4/s);}
 }
}
function tray({rect,text,creature,buttons,context:c},ui,v){
 const b=ui.geometry.trayBounds,s=v.scale;
 const gradient=(y,h,a,z)=>{const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,z);return g;};
 rect(b.x,b.y+5,b.w,b.h,'#071f2c',24);
 rect(b.x,b.y,b.w,b.h,gradient(b.y,b.h,'#f7ebca','#ad8c5d'),24,'#fff0bf');
 rect(b.x+5,b.y+5,b.w-10,b.h-10,gradient(b.y,b.h,'#418e8b','#164c5b'),20,'#b2d6be');
 rect(b.x+11,b.y+29/s,b.w-22,b.h-40/s,gradient(b.y,b.h,'#103f4d','#256d74'),15,'#539a99');
 text('待命区',b.x+14,b.y+19/s,12/s,'#fff0d0',750);
 text(`${Object.keys(ui.a.placements).length}/${ui.level.pieces.length} 已登船`,b.x+b.w-12,b.y+19/s,11/s,'#d4eade',600,'right');
 for(const p of ui.geometry.pieces.filter(p=>!p.locked)){
  if(!p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id,emphasized:ui.selected===p.id||ui.guide?.piece===p.id||ui.a.hint?.id===p.id});
  if(p.heavy&&!p.placed)text('重',p.tray.x+p.tray.w,p.tray.y,11/s,'#ffe09a',800,'right');
  if(p.placed){creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{alpha:.13});text('已登船',p.tray.x+p.tray.w/2,b.y+b.h-6/s,10/s,'#a2c1ba',500,'center');}
  if(ui.mode==='play')buttons.push({id:'piece-'+p.id,label:`选择伙伴 ${p.id}`,x:p.view.x,y:p.view.y,w:p.view.w,h:p.view.h,action:'select:'+p.id,piece:true});
 }
}
function tools({add},ui){
 const {toolsY:y,buttonH:h}=ui.geometry.ui,frozen=ui.mode==='launch'||!!ui.cabinMotion,heavy=ui.level.pieces.find(p=>p.id===ui.selected)?.heavy;
 for(const [i,id]of ['undo','rotate','hint'].entries())add({id,label:['撤销','旋转','提示'][i],icon:['undo','rotate','bulb'][i],x:18+i*122,y,w:110,h,kind:i===1?'tool-main':'tool',disabled:frozen||(i===0?!ui.a.history.length:i===1?!ui.selected||!!heavy:false),action:id});
}
function board(c,ui,b){
 clutchBrackets(c,ui,b);
 const hint=ui.a.hint,p=ui.level.pieces.find(p=>p.id===hint?.id);
 if(p&&hint.type==='place'&&!ui.drag){
  c.save();c.strokeStyle='#fff0a8';c.lineWidth=2;
  if(ui.a.placements[p.id])for(const [x,y]of occupied(p,ui.a.placements[p.id]))c.strokeRect(b.x+x*b.u+2,b.y+y*b.u+2,b.u-4,b.u-4);
  c.setLineDash([5,4]);c.fillStyle='#ffe5a033';
  for(const [x,y]of occupied(p,hint.pose)){c.fillRect(b.x+x*b.u+2,b.y+y*b.u+2,b.u-4,b.u-4);c.strokeRect(b.x+x*b.u+2,b.y+y*b.u+2,b.u-4,b.u-4);}c.restore();
 }
 if(p&&hint.type==='remove'){
  const t=ui.geometry.trayBounds;c.save();c.strokeStyle='#fff0a8';c.lineWidth=2;c.setLineDash([5,4]);c.strokeRect(t.x+4,t.y+4,t.w-8,t.h-8);c.restore();
 }
 if(!ui.notice?.error||!ui.notice.blocked?.length||ui.drag)return;
 c.save();c.strokeStyle='#ffb88c';c.lineWidth=4;
 for(const id of ui.notice.blocked){
  const p=ui.level.pieces.find(p=>p.id===id),pose=ui.a.placements[id];if(!pose)continue;
  const cells=occupied(p,pose),keys=new Set(cells.map(([x,y])=>`${x},${y}`));c.beginPath();
  for(const [x,y]of cells)for(const [dx,dy,ax,ay,bx,by]of [[0,-1,0,0,1,0],[1,0,1,0,1,1],[0,1,1,1,0,1],[-1,0,0,1,0,0]]){
   if(keys.has(`${x+dx},${y+dy}`))continue;c.moveTo(b.x+(x+ax)*b.u,b.y+(y+ay)*b.u);c.lineTo(b.x+(x+bx)*b.u,b.y+(y+by)*b.u);
  }c.stroke();
 }c.restore();
}
export const linkedUI={minHeight:560,layout:linkedLayout,header,note,controls,tray,tools,board,cabinBadge,controlsOnCabin:true};
