import {orient,occupied,cabinsFor} from './core.js';
import {cabinBadge,clutchBrackets,cabinControlGeometry,controlIcon} from './linked-clutch.js';

// Logical coordinates throughout. Fixed physical control sizes share the same
// viewport transform as the canvas, pointer input and accessible DOM buttons.
export function linkedLayout(level,a,v){
 const s=v.scale,h=v.logicalHeight,compact=h*s<620,rhythm=compact?.55:Math.min(1,h/844),buttonH=44/s;
 const toolsY=h-12/s-buttonH,trayH=Math.min(148,Math.max(100/s,h*.18));
 const tray={x:18,y:toolsY-12/s-trayH,w:354,h:trayH};
 const top=154/s,bottom=tray.y-42*rhythm-12/s;
 const u=Math.min(264/level.width,(bottom-top)/level.height);
 const board={x:(390-level.width*u)/2,y:(top+bottom-level.height*u)/2,u,w:level.width*u,h:level.height*u,rhythm};
 const waiting=level.pieces.filter(p=>!p.locked),slot=330/waiting.length;
 const pieces=level.pieces.map(p=>{
  const r=a.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
  const unit=Math.min(44,(slot-13)/cw,(tray.h-38/s)/ch),x=30+Math.max(0,waiting.indexOf(p))*slot+(slot-cw*unit)/2,y=tray.y+26/s+(tray.h-30/s-ch*unit)/2;
  const pose=a.placements[p.id],trayPose={x,y,u:unit,w:cw*unit,h:ch*unit};
  return {...p,r,oriented:cells,tray:trayPose,view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:trayPose,placed:!!pose};
 });
 return {board,pieces,boardAreaTop:board.y-16/s,boardAreaBottom:board.y+board.h+20/s,trayBounds:tray,ui:{compact,controlsY:board.y-56/s,toolsY,buttonH,noteY:60/s,celebrationY:Math.max(board.y+board.h+90/s,h*.65)}};
}
export function linkedMessage(ui){
 if(ui.notice?.error||ui.notice?.help)return ui.notice.text;
 if(ui.drag||ui.cabinMotion)return '';
 if(ui.guide?.stage!=='done'&&ui.guide?.text)return ui.guide.text;
 return '';
}
function header({text},ui,v){
 text(`第 ${ui.level.id} 关`,195,31/v.scale,18/v.scale,'#fff1d3',800,'center');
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
  rect(x-4/s,y-23/s,w+8/s,h+27/s,'#103444',12/s,color);
  text(side,cx,y-7/s,12/s,color,750,'center');
  add({id:i?'turn-cabin-1':'turn-cabin',label:'旋转'+side,visualLabel:'',x,y,w:h,h,kind:held?'setting-link':'main',disabled:frozen||held,action:'turn-cabin:'+i});
  controlIcon(context,ui,i,'turn',x+h/2,y+h/2,s);
  if(level.clutch){
   const hx=x+h+6/s;
   add({id:'hold-'+i,label:(held?'解锁':'锁定')+side,visualLabel:'',x:hx,y,w:h,h,kind:held?'main':'setting-link',disabled:frozen,action:'hold:'+i});
   controlIcon(context,ui,i,'hold',hx+h/2,y+h/2,s);
  }
 }
 if(level.gears){
  const centers=cabins.map((_,i)=>cabinControlGeometry(level,g.board,s,i).cx),y=g.board.y-6/s;
  // The bridge connects both turn controls only while the gear train is engaged.
  if(a.heldCabin===null){rect(centers[0],y,(centers[1]-centers[0]),2/s,'#ffe4a0',1/s);rect(195-4/s,y-3/s,8/s,8/s,'#ffe4a0',4/s);}
 }
}
function tray({rect,text,creature,buttons},ui,v){
 const b=ui.geometry.trayBounds,s=v.scale;
 rect(b.x,b.y,b.w,b.h,'#123f4d',18,'#94c9b9');
 text('待命区',b.x+14,b.y+19/s,12/s,'#d4eade',650);
 text(`${Object.keys(ui.a.placements).length}/${ui.level.pieces.length} 已登船`,b.x+b.w-12,b.y+19/s,11/s,'#d4eade',600,'right');
 for(const p of ui.geometry.pieces.filter(p=>!p.locked)){
  if(!p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id,emphasized:ui.selected===p.id||ui.guide?.piece===p.id});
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
