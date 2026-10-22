// Browser sample feedback only. Every cue comes from a committed move;
// no timers, saved flags, input locks or changes to puzzle coordinates.
import {occupied,cabinsFor} from './core.js';
const gold='#ffe4a0',blue='#a4eaff',mint='#baffdd';
// Keep the finale's full arrangement exclusive; early lessons reveal one layer at a time.
export const FEEDBACK_STAGES=[
 {strength:.35,sparks:2,notes:2,caption:'一转就位，全员登船'},
 {strength:.5,sparks:3,notes:3,caption:'借舱调头，重型也坐好了'},
 {strength:.6,sparks:3,notes:3,caption:'两边各就各位'},
 {strength:.72,sparks:4,notes:4,caption:'双舱配合，全员登船'},
 {strength:.82,sparks:4,notes:4,caption:'一稳一转，安排妥当'},
 {strength:1,sparks:6,notes:4,caption:'严丝合缝，漂亮！'},
];
const enabled=(level,save)=>!!level.cabin&&!!FEEDBACK_STAGES[level.id-1]&&save.feedback!==false;
const active=ui=>enabled(ui.level,ui.save);
const clamp=n=>Math.max(0,Math.min(1,n));
function ease(ui,t){
 if(!active(ui))return;
 if(ui.reduced)return 1;
 const strength=FEEDBACK_STAGES[ui.level.id-1].strength;
 if(ui.level.id===1)return t*t*(3-2*t);
 // Brief wind-up, powerful travel, then a small mechanical settling overshoot.
 const wind=ui.cabinMotion?.impact?.heavy ? .025*strength : 0,over=.04*strength;
 if(t<.12)return -wind*Math.sin(t/.12*Math.PI/2);
 if(t<.8){const p=(t-.12)/.68;return -wind+(1+wind+over)*(1-(1-p)**3);}
 const p=(t-.8)/.2;return 1+over*(1-p)**2;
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
 const m=ui.cabinMotion,impact=ui.resonance?.impact,cabins=cabinsFor(ui.level),stage=FEEDBACK_STAGES[ui.level.id-1];
 c.save();
 // Brackets physically anchor the held cabin. The transient latch pulse never
 // moves that cabin or suggests that the independent lesson has a clutch.
 if(ui.mode==='play'&&ui.level.clutch&&ui.a.heldCabin!==null){
  const cb=cabins[ui.a.heldCabin],x=b.x+cb.x*b.u,y=b.y+cb.y*b.u,size=cb.size*b.u;
  const pulse=impact?.type==='hold'&&!ui.reduced?1-clamp((ui.time-ui.resonance.at)/500):0;
  c.strokeStyle=ui.a.heldCabin?blue:gold;c.lineWidth=3+2*pulse;
  for(const [dx,dy,sx,sy]of [[0,0,1,1],[size,0,-1,1],[size,size,-1,-1],[0,size,1,-1]]){
   c.beginPath();c.moveTo(x+dx+sx*14,y+dy);c.lineTo(x+dx,y+dy);c.lineTo(x+dx,y+dy+sy*14);c.stroke();
  }
  const lx=x+size/2,ly=y+size+12;
  c.fillStyle='#163f45';c.fillRect(lx-9,ly-4,18,13);c.strokeRect(lx-7,ly-2,14,10);
  c.beginPath();c.arc(lx,ly-2,5,Math.PI,Math.PI*2);c.stroke();
 }
 if(m&&!ui.reduced){
  const t=clamp(m.elapsed/m.duration),rotation=ease(ui,t);
  for(const group of m.groups){
   const cb=cabins[group.index],size=cb.size*b.u,x=b.x+(cb.x+cb.size/2)*b.u,y=b.y+(cb.y+cb.size/2)*b.u,dir=group.turns===3?-1:1,color=group.index?blue:gold;
   for(const phase of (ui.level.id<4?[0]:[0,Math.PI]))arrow(c,x,y,size*.56,phase+rotation*Math.PI/2*dir,dir,color);
   if(m.impact?.heavy&&group.carried.includes(m.impact.heavy)){
    c.save();c.translate(x,y);c.rotate(rotation*Math.PI/2*dir);c.translate(-x,-y);
    heavyOutline(c,ui,b,m.before[m.impact.heavy],1);c.restore();
   }
  }
  if(m.groups.length===2){
   const [a,z]=cabins,x=b.x+(a.x+a.size/2)*b.u,end=b.x+(z.x+z.size/2)*b.u,y=b.y+b.h+24;
   c.strokeStyle=gold;c.lineWidth=2;c.setLineDash([5,5]);c.lineDashOffset=-m.elapsed/16;
   c.beginPath();c.moveTo(x,y);c.lineTo(end,y);c.stroke();c.setLineDash([]);
   for(const p of [t,1-t]){c.fillStyle=p===t?gold:blue;c.beginPath();c.arc(x+(end-x)*p,y,4,0,Math.PI*2);c.fill();}
  }
 }else if(impact&&ui.mode==='play'&&!ui.drag){
  const t=clamp((ui.time-ui.resonance.at)/700);
  if(impact.heavy){
   const pose=ui.a.placements[impact.heavy];heavyOutline(c,ui,b,pose,1-t);
   if(pose&&!ui.reduced){const cells=occupied(ui.level.pieces.find(p=>p.id===impact.heavy),pose),x=b.x+cells.reduce((s,v)=>s+v[0]+.5,0)/cells.length*b.u,y=b.y+cells.reduce((s,v)=>s+v[1]+.5,0)/cells.length*b.u;
    ring(c,x,y,12+t*35*stage.strength,gold,(1-t)*.8);sparks(c,x,y,t,gold,ui.level.id===6?10:6);
   }
  }
  if(!ui.reduced)for(const group of impact.groups){const cb=cabins[group.index];ring(c,b.x+(cb.x+cb.size/2)*b.u,b.y+(cb.y+cb.size/2)*b.u,cb.size*b.u*.48+t*12,group.index?blue:gold,(1-t)*.45*stage.strength);}
 }
 if(ui.mode==='launch'){
  const t=clamp(ui.launchTime/560);
  if(!ui.reduced){
   for(const [i,p]of ui.geometry.pieces.entries()){
    const phase=clamp((ui.launchTime-i*22)/350);
    if(phase>0&&phase<1)sparks(c,p.view.x+p.view.w/2,p.view.y+p.view.h/2,phase,i%2?gold:mint,stage.sparks);
   }
   if(ui.level.id===6)ring(c,b.x+b.w/2,b.y+b.h/2,65+t*80,gold,1-t);
   else if(ui.level.id>=3)for(const [i,cb]of cabins.entries())ring(c,b.x+(cb.x+cb.size/2)*b.u,b.y+(cb.y+cb.size/2)*b.u,cb.size*b.u*.4+t*10,i?blue:gold,(1-t)*stage.strength*.65);
  }
 }
 c.restore();
}
function cue(ui){
 if(!active(ui)||ui.drag||!ui.resonance?.impact)return;
 // The level 2/5 actionable instruction wins while its step is unfinished.
 if(ui.guide&&ui.guide.stage!=='done'&&!ui.cabinMotion)return;
 const {heavy,groups,type,held}=ui.resonance.impact;
 if(type==='hold')return held===null?'锁扣松开，两舱重新联动':`${held===0?'左':'右'}舱已锁定，另一边自由转`;
 if(ui.level.id===3){const side=groups[0].index;return ui.cabinMotion?`只转${side===0?'左':'右'}舱 · ${side===0?'右':'左'}舱保持不动`:`${side===0?'左':'右'}舱就位！两边可以分开安排`;}
 if(cabinsFor(ui.level).length===1&&!heavy)return ui.cabinMotion?'一转，全舱一起换位！':'咔哒！全舱就位，继续安排伙伴';
 if(ui.cabinMotion)return heavy?(groups.length===2?'重型调头！两舱反向接力':'重型调头！稳稳带过去'):groups.length===2?'双舱咬合 · 一起换位！':'稳住一边，另一舱就位';
 return heavy?'咔哒！重型已调头，稳稳就位':groups.length===2?'双舱就位！新的空缺出现了':'单舱就位！固定的一边保持不动';
}
function overlay(c,ui,b){
 if(!active(ui)||ui.mode!=='launch')return;
 const sy=(b.y+b.h/2)/354,t=ui.launchTime;
 c.save();c.textAlign='center';c.textBaseline='middle';
 const y=ui.geometry?.ui?.celebrationY??535*sy;
 if(ui.level.id===6&&!ui.reduced){
  const p=clamp(t/900);c.globalAlpha=1-p*.65;
  for(let i=0;i<24;i++){const side=i%2?1:-1,x=195+side*(45+(i%5)*19+p*45),yy=y-80+(i%7)*17+p*85;
   c.save();c.translate(x,yy);c.rotate(i+p*4);c.fillStyle=[gold,blue,mint,'#ffbaae'][i%4];c.fillRect(-2,-4,4,8);c.restore();}
 }
 if(ui.level.id!==6){
  c.globalAlpha=1;c.fillStyle='#123f4e';c.strokeStyle='#9acdc0';c.lineWidth=1.5;
  c.beginPath();c.roundRect(85,y-31,220,62,14);c.fill();c.stroke();
  c.fillStyle='#e2fff0';c.font='700 18px system-ui';c.fillText(`${Object.keys(ui.a.placements).length} / ${ui.level.pieces.length} · 全员登船`,195,y-9);
  c.fillStyle='#bcded7';c.font='500 12px system-ui';c.fillText(FEEDBACK_STAGES[ui.level.id-1].caption,195,y+15);
  c.restore();return;
 }
 c.globalAlpha=1;c.fillStyle='#123f4e';c.strokeStyle=gold;c.lineWidth=2;
 c.beginPath();c.roundRect(73,y-42,244,84,18);c.fill();c.stroke();
 c.fillStyle=gold;c.font='800 25px system-ui';c.fillText('7 / 7 · 全员到齐',195,y-10);
 c.fillStyle='#dbfff0';c.font='600 14px system-ui';c.fillText(t<560?'严丝合缝，漂亮！':t<760?'舱门锁定 · 引擎点火':'接力完成，出发！',195,y+22);
 c.restore();
}
export const linkedFeel={enabled,ease,paint,cue,overlay,
 turn(level,status){if(!enabled(level,{}))return null;return {groups:status.groups,heavy:level.pieces.find(p=>p.heavy&&status.carried.includes(p.id))?.id??null};},
 hold(level,a){if(!level.clutch||!enabled(level,{}))return null;return {type:'hold',held:a.heldCabin,groups:[],heavy:null};}
};
