import {orient,occupied,cabinsFor} from './core.js';
import {linkedFeel} from './linked-feel.js';
import {cabinBadge,clutchBrackets} from './linked-clutch.js';

// Logical coordinates throughout. Fixed physical control sizes share the same
// viewport transform as the canvas, pointer input and accessible DOM buttons.
export function linkedLayout(level,a,v){
 const s=v.scale,h=v.logicalHeight,compact=h*s<620,rhythm=compact?.55:Math.min(1,h/844),buttonH=44/s,gap=8/s;
 const toolsY=h-12/s-buttonH,trayH=Math.min(148,Math.max(100/s,h*.18));
 const tray={x:18,y:toolsY-12/s-trayH,w:354,h:trayH};
 const controlsY=tray.y-12/s-buttonH-(level.clutch&&!compact?buttonH+gap:0);
 const top=118/s+64*rhythm,bottom=controlsY-42*rhythm-10/s;
 const u=Math.min(264/level.width,(bottom-top)/level.height);
 const board={x:(390-level.width*u)/2,y:(top+bottom-level.height*u)/2,u,w:level.width*u,h:level.height*u,rhythm};
 const waiting=level.pieces.filter(p=>!p.locked),slot=330/waiting.length;
 const pieces=level.pieces.map(p=>{
  const r=a.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
  const unit=Math.min(44,(slot-13)/cw,(tray.h-38/s)/ch),x=30+Math.max(0,waiting.indexOf(p))*slot+(slot-cw*unit)/2,y=tray.y+26/s+(tray.h-30/s-ch*unit)/2;
  const pose=a.placements[p.id],trayPose={x,y,u:unit,w:cw*unit,h:ch*unit};
  return {...p,r,oriented:cells,tray:trayPose,view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:trayPose,placed:!!pose};
 });
 return {board,pieces,boardAreaTop:board.y-16/s,boardAreaBottom:board.y+board.h+20/s,trayBounds:tray,ui:{compact,controlsY,toolsY,buttonH,gap,noteY:103/s,celebrationY:Math.max(board.y+board.h+90/s,h*.65)}};
}
export function linkedMessage(ui){
 if(ui.notice?.error)return ui.notice.text;
 if(ui.preview)return ui.preview.valid?'松手，让伙伴坐好':'这里放不下，换个空位';
 if(ui.guide?.stage!=='done'&&ui.guide?.text)return ui.guide.text;
 const feedback=linkedFeel.cue(ui);if(feedback)return feedback;
 if(ui.landing)return ui.landing.boarded?'坐好了！继续安排下一位':'位置调整好了';
 if(ui.notice)return ui.notice.text;
 const selected=ui.level.pieces.find(p=>p.id===ui.selected);
 if(selected)return selected.heavy?'重型伙伴要借船舱调头':'拖动伙伴，或点下方旋转';
 return '拖动伙伴，填满船舱';
}
function header({text},ui,v){
 const s=v.scale,a=ui.a,l=ui.level;
 text(`${l.id}/6  ${l.title}`,195,58/s,18/s,'#fff1d3',800,'center',350);
 const state=l.gears?(a.heldCabin===null?'双舱联动':`${a.heldCabin?'右':'左'}舱锁定`):cabinsFor(l).length>1?'左右独立':'整舱换位';
 text(`登船 ${Object.keys(a.placements).length}/${l.pieces.length}  ·  ${state}`,195,79/s,12/s,'#d2e8df',600,'center');
}
function note({rect,text},ui,v){
 const y=ui.geometry.ui.noteY,s=v.scale;
 rect(14,y-17/s,362,28/s,'#082f3deb',10);
 text(linkedMessage(ui),195,y,13/s,ui.notice?.error?'#ffcfaa':'#f3f6e8',650,'center',342);
}
function controls({add,rect,text},ui,v){
 const {level,a,geometry:g}=ui,{controlsY:y,buttonH:h,gap,compact}=g.ui,cabins=cabinsFor(level),two=cabins.length>1,inline=compact&&level.clutch;
 for(const [i]of cabins.entries()){
  const held=a.heldCabin===i,moving=ui.cabinMotion?.groups.some(group=>group.index===i),groupW=(354-12/v.scale)/2;
  const x=inline?18+i*(groupW+12/v.scale):two?28+i*174:55,w=inline?groupW-54/v.scale:two?160:280;
  const side=i?'右舱':'左舱',color=i?'#a4eaff':'#ffe4a0';
  if(inline)rect(x-3/v.scale,y-3/v.scale,groupW+6/v.scale,h+6/v.scale,'#082c3c',15,color);
  const secondary=ui.guide?.stage==='load'||ui.guide?.stage==='hold';
  add({id:i?'turn-cabin-1':'turn-cabin',label:held?'已锁定':ui.cabinMotion?(moving?'转动中…':'保持不动'):two?(i?'转右舱 ↻':'转左舱 ↻'):'转船舱 ↻',x,y,w,h,kind:secondary?'setting-link':'main',disabled:!!ui.cabinMotion||held,action:'turn-cabin:'+i});
  rect(x+18,y+h-3/v.scale,w-36,2/v.scale,i?'#a4eaff':'#ffe4a0',1);
  if(level.clutch){
   const hx=inline?x+w+6/v.scale:x,hy=inline?y:y+h+gap,hw=inline?48/v.scale:w,primary=ui.guide?.stage==='hold';
   add({id:'hold-'+i,label:(held?'解锁':'锁定')+side,...(inline?{visualLabel:''}:{}),x:hx,y:hy,w:hw,h,kind:primary?'main':'setting-link',disabled:!!ui.cabinMotion,action:'hold:'+i});
   if(inline){
    const ink=primary?'#183f47':ui.cabinMotion?'#b2c4c9':color;
    text(side,hx+hw/2,hy+17/v.scale,12/v.scale,ink,750,'center',hw-8/v.scale);
    text(held?'解锁':'锁定',hx+hw/2,hy+34/v.scale,13/v.scale,ink,750,'center',hw-8/v.scale);
   }
  }
 }
}
function tray({rect,text,creature,buttons},ui,v){
 const b=ui.geometry.trayBounds,s=v.scale;
 rect(b.x,b.y,b.w,b.h,'#123f4d',18,'#94c9b9');
 text('待命区',b.x+14,b.y+19/s,12/s,'#d4eade',650);
 for(const p of ui.geometry.pieces.filter(p=>!p.locked)){
  if(!p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id,emphasized:ui.selected===p.id||ui.guide?.piece===p.id});
  if(p.heavy&&!p.placed)text('重',p.tray.x+p.tray.w,p.tray.y,11/s,'#ffe09a',800,'right');
  if(p.placed){creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{alpha:.13});text('已登船',p.tray.x+p.tray.w/2,b.y+b.h-6/s,10/s,'#a2c1ba',500,'center');}
  if(ui.mode==='play')buttons.push({id:'piece-'+p.id,label:`选择伙伴 ${p.id}`,x:p.view.x,y:p.view.y,w:p.view.w,h:p.view.h,action:'select:'+p.id,piece:true});
 }
}
function tools({add},ui){
 const {toolsY:y,buttonH:h}=ui.geometry.ui,frozen=ui.mode==='launch'||!!ui.cabinMotion,heavy=ui.level.pieces.find(p=>p.id===ui.selected)?.heavy;
 add({id:'undo',label:'撤销',icon:'undo',x:28,y,w:150,h,kind:'setting-link',disabled:frozen||!ui.a.history.length,action:'undo'});
 add({id:'rotate',label:'旋转伙伴 ↻',x:190,y,w:172,h,kind:'main',disabled:frozen||!ui.selected||!!heavy,action:'rotate'});
}
function board(c,ui,b){
 clutchBrackets(c,ui,b);
 // Teach the mapping in the empty strip below the hull; never cover puzzle cells.
 if(ui.mode==='play'&&ui.level.id===5&&ui.geometry.ui.compact&&!ui.drag&&!ui.cabinMotion&&['hold','solo'].includes(ui.guide?.stage)){
  const g=ui.geometry.ui,s=44/g.buttonH,inline=g.compact,groupW=(354-12/s)/2;
  c.save();c.lineWidth=1.5/s;
  for(const [i,cb]of cabinsFor(ui.level).entries()){
   if(ui.guide.stage==='solo'&&ui.a.heldCabin===i)continue;
   const x=inline?18+i*(groupW+12/s):28+i*174,w=inline?groupW-54/s:160;
   const to=ui.guide.stage==='hold'&&inline?x+w+30/s:x+w/2,sy=b.y+b.h+42*b.rhythm+2/s,ey=g.controlsY-5/s;
   c.strokeStyle=i?'#a4eaff':'#ffe4a0';c.fillStyle=c.strokeStyle;
   c.beginPath();c.moveTo(b.x+(cb.x+cb.size/2)*b.u,sy);c.lineTo(to,ey-3/s);c.stroke();
   c.beginPath();c.moveTo(to,ey);c.lineTo(to-3/s,ey-4/s);c.lineTo(to+3/s,ey-4/s);c.closePath();c.fill();
  }c.restore();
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
export const linkedUI={minHeight:560,layout:linkedLayout,header,note,controls,tray,tools,board,cabinBadge};
