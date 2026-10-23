// Generated from demo/linked-feel.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');
// Shared cabin feedback. Every cue comes from a committed move;
// no timers, saved flags, input locks or changes to puzzle coordinates.
const {occupied,cabinsFor}=require('./core.js');
const gold='#ffe4a0',blue='#a4eaff',mint='#baffdd';
// Keep the finale's full arrangement exclusive; early lessons reveal one layer at a time.
const FEEDBACK_STAGES=[
 {strength:.35,sparks:2,notes:2,caption:'一转就位，全员登船'},
 {strength:.5,sparks:3,notes:3,caption:'借舱调头，重型也坐好了'},
 {strength:.6,sparks:3,notes:3,caption:'两边各就各位'},
 {strength:.72,sparks:4,notes:4,caption:'双舱配合，全员登船'},
 {strength:.82,sparks:4,notes:4,caption:'一稳一转，安排妥当'},
 {strength:1,sparks:6,notes:4,caption:'严丝合缝，漂亮！'},
];
const stageId=level=>level.feedbackStage??level.id;
const enabled=(level,save)=>!!level.cabin&&!!FEEDBACK_STAGES[stageId(level)-1]&&save.feedback!==false;
const active=ui=>enabled(ui.level,ui.save);
const clamp=n=>Math.max(0,Math.min(1,n));
function land(level,a,id){
 const heavy=level.pieces.filter(p=>p.heavy),piece=heavy.find(p=>p.id===id),pose=a.placements[id],before=a.history[a.history.length-1]?.placements[id];
 if(!level.cabin||heavy.length<2||!piece||!pose)return null;
 const cabinOf=p=>p?cabinsFor(level).findIndex(cb=>occupied(piece,p).every(([x,y])=>x>=cb.x&&x<cb.x+cb.size&&y>=cb.y&&y<cb.y+cb.size)):-1;
 const to=cabinOf(pose),from=cabinOf(before),count=heavy.filter(p=>a.placements[p.id]).length;
 if(to<0)return null;
 if(from>=0&&from!==to)return {kind:'transfer',side:to,count,text:`✓ 已换到${to?'右':'左'}舱`};
 if(!before)return {kind:'boarding',side:to,count,text:count===1?'✓ 第1位重型已登船':'✓ 两位重型已登船'};
 return null;
}
function landingCue(ui){
 if(!ui.landing?.milestone||!active(ui)||ui.mode!=='play'||ui.modal||ui.drag||ui.cabinMotion||ui.notice?.error||ui.a.hint||ui.time-ui.landing.at>=900)return;
 return ui.landing.milestone.text;
}
function ease(ui,t){
 if(!active(ui))return;
 if(ui.reduced)return 1;
 const strength=FEEDBACK_STAGES[stageId(ui.level)-1].strength;
 if(stageId(ui.level)===1)return t*t*(3-2*t);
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
function heavyOutline(c,ui,b,pose,alpha,id){
 const piece=ui.level.pieces.find(p=>p.id===id);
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
 if(!active(ui)||ui.mode==='play'&&ui.a.hint?.status==='ready'&&!ui.cabinMotion)return;
 const m=ui.cabinMotion,impact=ui.resonance?.impact,cabins=cabinsFor(ui.level),stage=FEEDBACK_STAGES[stageId(ui.level)-1];
 c.save();
 if(landingCue(ui)&&ui.time-ui.landing.at<650){
  const t=(ui.time-ui.landing.at)/650,p=ui.geometry.pieces.find(p=>p.id===ui.landing.id);
  // A brief local latch, clipped to the ship. No burst over the machine display.
  c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();
  heavyOutline(c,ui,b,ui.landing.pose,1-t,p.id);
  const [cx,cy]=p.oriented[p.oriented.length-1],x=p.view.x+(cx+.7)*b.u,y=p.view.y+(cy+.24)*b.u,r=Math.min(10,b.u*.23);
  c.globalAlpha=ui.reduced?1:Math.min(1,(1-t)*3);c.fillStyle='#123f4e';c.strokeStyle=mint;c.lineWidth=2;
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
  c.beginPath();c.moveTo(x-r*.5,y);c.lineTo(x-r*.1,y+r*.35);c.lineTo(x+r*.55,y-r*.4);c.stroke();c.restore();
 }
 if(m&&!ui.reduced){
  const t=clamp(m.elapsed/m.duration),rotation=ease(ui,t);
  for(const group of m.groups){
   const cb=cabins[group.index],size=cb.size*b.u,x=b.x+(cb.x+cb.size/2)*b.u,y=b.y+(cb.y+cb.size/2)*b.u,dir=group.turns===3?-1:1,color=group.index?blue:gold;
   for(const phase of (stageId(ui.level)<4?[0]:[0,Math.PI]))arrow(c,x,y,size*.56,phase+rotation*Math.PI/2*dir,dir,color);
   for(const id of m.impact?.heavies??[]){if(!group.carried.includes(id))continue;
    c.save();c.translate(x,y);c.rotate(rotation*Math.PI/2*dir);c.translate(-x,-y);
    heavyOutline(c,ui,b,m.before[id],1,id);c.restore();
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
  for(const id of impact.heavies??[]){
   const pose=ui.a.placements[id];heavyOutline(c,ui,b,pose,1-t,id);
   if(pose&&!ui.reduced){const cells=occupied(ui.level.pieces.find(p=>p.id===id),pose),x=b.x+cells.reduce((s,v)=>s+v[0]+.5,0)/cells.length*b.u,y=b.y+cells.reduce((s,v)=>s+v[1]+.5,0)/cells.length*b.u;
    ring(c,x,y,12+t*35*stage.strength,gold,(1-t)*.8);sparks(c,x,y,t,gold,stageId(ui.level)===6?10:6);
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
   if(stageId(ui.level)===6)ring(c,b.x+b.w/2,b.y+b.h/2,65+t*80,gold,1-t);
   else if(stageId(ui.level)>=3)for(const [i,cb]of cabins.entries())ring(c,b.x+(cb.x+cb.size/2)*b.u,b.y+(cb.y+cb.size/2)*b.u,cb.size*b.u*.4+t*10,i?blue:gold,(1-t)*stage.strength*.65);
  }
 }
 c.restore();
}
function cue(ui){
 if(!active(ui)||ui.drag||ui.a.hint?.status==='ready'||!ui.resonance?.impact)return;
 // The level 2/5 actionable instruction wins while its step is unfinished.
 if(ui.guide&&ui.guide.stage!=='done'&&!ui.cabinMotion)return;
 const {heavy,groups,type,held}=ui.resonance.impact;
 if(type==='hold')return held===null?'锁扣松开，两舱重新联动':`${held===0?'左':'右'}舱已锁定，另一边自由转`;
 if(ui.resonance.impact.heavies?.length>1)return ui.cabinMotion?'两位一起调头！':'咔哒！两位重型一起就位';
 if(stageId(ui.level)===3){const side=groups[0].index;return ui.cabinMotion?`只转${side===0?'左':'右'}舱 · ${side===0?'右':'左'}舱保持不动`:`${side===0?'左':'右'}舱就位！两边可以分开安排`;}
 if(cabinsFor(ui.level).length===1&&!heavy)return ui.cabinMotion?'一转，全舱一起换位！':'咔哒！全舱就位，继续安排伙伴';
 if(ui.cabinMotion)return heavy?(groups.length===2?'重型调头！两舱反向接力':'重型调头！稳稳带过去'):groups.length===2?'双舱咬合 · 一起换位！':'稳住一边，另一舱就位';
 return heavy?'咔哒！重型已调头，稳稳就位':groups.length===2?'双舱就位！新的空缺出现了':'单舱就位！固定的一边保持不动';
}
function overlay(c,ui,b){
 if(!active(ui)||ui.mode!=='launch')return;
 const sy=(b.y+b.h/2)/354,t=ui.launchTime;
 c.save();c.textAlign='center';c.textBaseline='middle';
 const y=ui.geometry?.ui?.celebrationY??535*sy;
 if(stageId(ui.level)===6&&!ui.reduced){
  const p=clamp(t/900);c.globalAlpha=1-p*.65;
  for(let i=0;i<24;i++){const side=i%2?1:-1,x=195+side*(45+(i%5)*19+p*45),yy=y-80+(i%7)*17+p*85;
   c.save();c.translate(x,yy);c.rotate(i+p*4);c.fillStyle=[gold,blue,mint,'#ffbaae'][i%4];c.fillRect(-2,-4,4,8);c.restore();}
 }
 if(stageId(ui.level)!==6){
  c.globalAlpha=1;c.fillStyle='#123f4e';c.strokeStyle='#9acdc0';c.lineWidth=1.5;
  c.beginPath();roundedRectPath(c,85,y-31,220,62,14);c.fill();c.stroke();
  c.fillStyle='#e2fff0';c.font='bold 18px system-ui';c.fillText(`${Object.keys(ui.a.placements).length} / ${ui.level.pieces.length} · 全员登船`,195,y-9);
  c.fillStyle='#bcded7';c.font='normal 12px system-ui';c.fillText(FEEDBACK_STAGES[stageId(ui.level)-1].caption,195,y+15);
  c.restore();return;
 }
 c.globalAlpha=1;c.fillStyle='#123f4e';c.strokeStyle=gold;c.lineWidth=2;
 c.beginPath();roundedRectPath(c,73,y-42,244,84,18);c.fill();c.stroke();
 c.fillStyle=gold;c.font='bold 25px system-ui';c.fillText(`${ui.level.pieces.length} / ${ui.level.pieces.length} · 全员到齐`,195,y-10);
 c.fillStyle='#dbfff0';c.font='bold 14px system-ui';c.fillText(t<560?'严丝合缝，漂亮！':t<760?'舱门锁定 · 引擎点火':'接力完成，出发！',195,y+22);
 c.restore();
}
const linkedFeel={enabled,ease,paint,cue,overlay,land,landingCue,
 turn(level,status){if(!enabled(level,{}))return null;const heavies=level.pieces.filter(p=>p.heavy&&status.carried.includes(p.id)).map(p=>p.id);return {groups:status.groups,heavy:heavies[0]??null,heavies};},
 hold(level,a){if(!level.clutch||!enabled(level,{}))return null;return {type:'hold',held:a.heldCabin,groups:[],heavy:null};}
};

module.exports={FEEDBACK_STAGES,linkedFeel};
