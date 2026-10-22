// Browser sample feedback only. Every cue comes from a committed move;
// no timers, saved flags, input locks or changes to puzzle coordinates.
import {occupied} from './core.js';
const gold='#ffe4a0',blue='#a4eaff',mint='#baffdd';
const enabled=(level,save)=>level.id===6&&save.feedback!==false;
const active=ui=>enabled(ui.level,ui.save);
const clamp=n=>Math.max(0,Math.min(1,n));
function ease(ui,t){
 if(!active(ui))return;
 if(ui.reduced)return 1;
 // Brief wind-up, powerful travel, then a small mechanical settling overshoot.
 if(t<.12)return -.025*Math.sin(t/.12*Math.PI/2);
 if(t<.8){const p=(t-.12)/.68;return -.025+1.065*(1-(1-p)**3);}
 const p=(t-.8)/.2;return 1+.04*(1-p)**2;
}
function ring(c,x,y,r,color,alpha=1){
 c.save();c.globalAlpha*=alpha;c.strokeStyle=color;c.lineWidth=3;
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore();
}
function arrow(c,x,y,r,angle,dir,color){
 c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=3;c.lineCap='round';
 c.beginPath();c.arc(x,y,r,angle-dir*.85,angle,dir<0);c.stroke();
 c.translate(x+Math.cos(angle)*r,y+Math.sin(angle)*r);c.rotate(angle+dir*Math.PI/2);
 c.beginPath();c.moveTo(6,0);c.lineTo(-5,-4);c.lineTo(-5,4);c.closePath();c.fill();c.restore();
}
function sparks(c,x,y,t,color,count=10){
 c.save();c.strokeStyle=color;c.lineWidth=2;c.globalAlpha*=1-t;
 for(let i=0;i<count;i++){const a=i/count*Math.PI*2,r=10+t*28;
  c.beginPath();c.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.lineTo(x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6));c.stroke();
 }c.restore();
}
function heavyOutline(c,ui,b,pose,alpha){
 const piece=ui.level.pieces.find(p=>p.heavy);
 if(!piece||!pose)return;
 c.save();c.globalAlpha*=alpha;c.strokeStyle=gold;c.lineWidth=3;c.shadowColor=gold;c.shadowBlur=ui.reduced?0:10;
 const cells=occupied(piece,pose),keys=new Set(cells.map(([x,y])=>`${x},${y}`));
 c.beginPath();
 for(const [x,y]of cells)for(const [dx,dy,ax,ay,bx,by]of [[0,-1,0,0,1,0],[1,0,1,0,1,1],[0,1,1,1,0,1],[-1,0,0,1,0,0]]){
  if(keys.has(`${x+dx},${y+dy}`))continue;
  c.moveTo(b.x+(x+ax)*b.u,b.y+(y+ay)*b.u);c.lineTo(b.x+(x+bx)*b.u,b.y+(y+by)*b.u);
 }c.stroke();c.restore();
}
function paint(c,ui,b){
 if(!active(ui))return;
 const m=ui.cabinMotion,impact=ui.resonance?.impact;
 c.save();
 if(m&&!ui.reduced){
  const t=clamp(m.elapsed/m.duration),rotation=ease(ui,t);
  for(const group of m.groups){
   const cb=ui.level.cabins[group.index],size=cb.size*b.u,x=b.x+(cb.x+cb.size/2)*b.u,y=b.y+(cb.y+cb.size/2)*b.u,dir=group.turns===3?-1:1,color=group.index?blue:gold;
   for(const phase of [0,Math.PI])arrow(c,x,y,size*.56,phase+rotation*Math.PI/2*dir,dir,color);
   if(m.impact?.heavy&&group.carried.includes(m.impact.heavy)){
    c.save();c.translate(x,y);c.rotate(rotation*Math.PI/2*dir);c.translate(-x,-y);
    heavyOutline(c,ui,b,m.before[m.impact.heavy],1);c.restore();
   }
  }
  if(m.groups.length===2){
   const [a,z]=ui.level.cabins,x=b.x+(a.x+a.size/2)*b.u,end=b.x+(z.x+z.size/2)*b.u,y=b.y+b.h+24;
   c.strokeStyle=gold;c.lineWidth=2;c.setLineDash([5,5]);c.lineDashOffset=-m.elapsed/16;
   c.beginPath();c.moveTo(x,y);c.lineTo(end,y);c.stroke();c.setLineDash([]);
   for(const p of [t,1-t]){c.fillStyle=p===t?gold:blue;c.beginPath();c.arc(x+(end-x)*p,y,4,0,Math.PI*2);c.fill();}
  }
 }else if(impact&&ui.mode==='play'&&!ui.drag){
  const t=clamp((ui.time-ui.resonance.at)/700);
  if(impact.heavy){
   const pose=ui.a.placements[impact.heavy];heavyOutline(c,ui,b,pose,1-t);
   if(pose&&!ui.reduced){const cells=occupied(ui.level.pieces.find(p=>p.id===impact.heavy),pose),x=b.x+cells.reduce((s,v)=>s+v[0]+.5,0)/cells.length*b.u,y=b.y+cells.reduce((s,v)=>s+v[1]+.5,0)/cells.length*b.u;
    ring(c,x,y,12+t*35,gold,(1-t)*.8);sparks(c,x,y,t,gold);
   }
  }
  if(!ui.reduced)for(const group of impact.groups){const cb=ui.level.cabins[group.index];ring(c,b.x+(cb.x+cb.size/2)*b.u,b.y+(cb.y+cb.size/2)*b.u,cb.size*b.u*.48+t*12,group.index?blue:gold,(1-t)*.45);}
 }
 if(ui.mode==='launch'){
  const t=clamp(ui.launchTime/560);
  if(!ui.reduced){
   for(const [i,p]of ui.geometry.pieces.entries()){
    const phase=clamp((ui.launchTime-i*22)/350);
    if(phase>0&&phase<1)sparks(c,p.view.x+p.view.w/2,p.view.y+p.view.h/2,phase,i%2?gold:mint,6);
   }
   ring(c,b.x+b.w/2,b.y+b.h/2,65+t*80,gold,1-t);
  }
 }
 c.restore();
}
function cue(ui){
 if(!active(ui)||ui.drag||!ui.resonance?.impact)return;
 const {heavy,groups}=ui.resonance.impact;
 if(ui.cabinMotion)return heavy?(groups.length===2?'重型调头！两舱反向接力':'重型调头！稳稳带过去'):groups.length===2?'双舱咬合 · 一起换位！':'稳住一边，另一舱就位';
 return heavy?'咔哒！重型已调头，稳稳就位':groups.length===2?'双舱就位！新的空缺出现了':'单舱就位！固定的一边保持不动';
}
function overlay(c,ui,b){
 if(!active(ui)||ui.mode!=='launch')return;
 const sy=(b.y+b.h/2)/354,t=ui.launchTime;
 c.save();c.textAlign='center';c.textBaseline='middle';
 const y=535*sy;
 if(!ui.reduced){
  const p=clamp(t/900);c.globalAlpha=1-p*.65;
  for(let i=0;i<24;i++){const side=i%2?1:-1,x=195+side*(45+(i%5)*19+p*45),yy=y-80+(i%7)*17+p*85;
   c.save();c.translate(x,yy);c.rotate(i+p*4);c.fillStyle=[gold,blue,mint,'#ffbaae'][i%4];c.fillRect(-2,-4,4,8);c.restore();}
 }
 c.globalAlpha=1;c.fillStyle='#123f4e';c.strokeStyle=gold;c.lineWidth=2;
 c.beginPath();c.roundRect(73,y-42,244,84,18);c.fill();c.stroke();
 c.fillStyle=gold;c.font='800 25px system-ui';c.fillText('7 / 7 · 全员到齐',195,y-10);
 c.fillStyle='#dbfff0';c.font='600 14px system-ui';c.fillText(t<560?'严丝合缝，漂亮！':t<760?'舱门锁定 · 引擎点火':'接力完成，出发！',195,y+22);
 c.restore();
}
export const linkedFeel={enabled,ease,paint,cue,overlay,
 turn(level,status){if(level.id!==6)return null;return {groups:status.groups,heavy:level.pieces.find(p=>p.heavy&&status.carried.includes(p.id))?.id??null};}
};
