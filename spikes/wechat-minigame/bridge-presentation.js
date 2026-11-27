const {createBridgeLayout}=require('./bridge-layout.js');
const {project,rotateXY,rot2,dragPose,clamp}=require('./bridge-geometry.js');
const {ink,paper,teal,rounded,label,lines,pane,leatherPane,icon,toolButton}=require('./bridge-art.js');
const colors={A:'#e9ac63',B:'#a7bf86',C:'#b69bd0'};
const faces=[{axis:'X',sign:1,n:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},{axis:'Y',sign:1,n:[0,1,0],v:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]]},{axis:'X',sign:-1,n:[-1,0,0],v:[[0,0,0],[0,1,0],[0,1,1],[0,0,1]]},{axis:'Y',sign:-1,n:[0,-1,0],v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},{axis:'Z',sign:1,n:[0,0,1],v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]}];
const inside=(p,r)=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;
const shade=(hex,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
const layerAlpha=(z,cut)=>cut<=1?(z===0?1-cut*.85:1):(z===0?.15+.85*(cut-1):2-cut);
function poly(c,ps,fill,stroke='#73563c',dash=false){c.beginPath();ps.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}c.strokeStyle=stroke;c.lineWidth=dash?1.2:.8;c.setLineDash(dash?[4,3]:[]);c.stroke();c.setLineDash([]);}
function routeOutline(c,ps,color,width=1.6){c.beginPath();ps.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.strokeStyle=color;c.lineWidth=width;c.setLineDash([3,2]);c.stroke();c.setLineDash([]);}
function body(env,items,g,view=0,{ghost=false,hit=false,location='world',cut=0,tint=null}={}){
 const {c,surfaces}=env;
 if(cut>1.5&&location==='world'&&!ghost){
  for(const item of items)if(item.c[2]===0){const [x,y,z]=item.c,points=[[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]].map(q=>project(q,g,view));poly(c,points,shade(colors[item.id],1),'#755a41');if(hit)surfaces.push({id:item.id,axis:'Z',direction:1,cell:[x,y,-1],points,location,grid:g,view});}
  return;
 }
 const shown=items.filter(item=>layerAlpha(item.c[2],cut)>.02),used=new Set(shown.filter(item=>layerAlpha(item.c[2],cut)>.9).map(item=>item.c.join(',')));
 const order=shown.map(item=>({...item,depth:rotateXY([item.c[0]+.5,item.c[1]+.5,item.c[2]],view)})).sort((a,b)=>a.depth[0]+a.depth[1]-b.depth[0]-b.depth[1]||a.c[2]-b.c[2]);
 for(const item of order)for(const face of faces){const [nx,ny]=rot2(face.n[0],face.n[1],view);if(face.axis!=='Z'&&nx+ny<=0)continue;if(used.has(item.c.map((n,i)=>n+face.n[i]).join(',')))continue;
  const points=face.v.map(v=>project(v.map((n,i)=>n+item.c[i]),g,view)),alpha=layerAlpha(item.c[2],cut);c.save();c.globalAlpha=alpha*(ghost?.58:1);poly(c,points,ghost?(tint??'#b8c4bf'):shade(colors[item.id],face.axis==='Z'?1:nx>0?.72:.87),ghost?'#eef3ef':'#755a41',ghost);c.restore();
  if(hit&&alpha>.5)surfaces.push({id:item.id,axis:face.axis,direction:face.sign,cell:item.c,points,location,grid:g,view});
 }
}
function fitted(env,id,turn,cx,cy,w,h,{hit=false,ghost=false,cut=0}={}){
 const cs=env.game.ORIENTATIONS[id][turn],points=cs.flatMap(q=>faces.flatMap(face=>face.v.map(v=>{const a=rotateXY(v.map((n,i)=>n+q[i]),0);return [a[0]-a[1],(a[0]+a[1])*.48-a[2]];}))),min=i=>Math.min(...points.map(p=>p[i])),max=i=>Math.max(...points.map(p=>p[i]));
 const u=Math.min(env.compact?14:20,w/(max(0)-min(0)),h/(max(1)-min(1))),g={ox:cx-(min(0)+max(0))*u/2,oy:cy-(min(1)+max(1))*u/2,u,v:u*.48,h:u};
 body(env,cs.map(c=>({id,c})),g,0,{hit,ghost,location:'tray',cut});return {x:cx-w/2,y:cy-h/2,w,h};
}
function arrow(c,from,to,color,width=1.6){const angle=Math.atan2(to.y-from.y,to.x-from.x),length=Math.hypot(to.x-from.x,to.y-from.y);if(length<8)return;const head=Math.min(8,length*.3),ex=to.x-Math.cos(angle)*head,ey=to.y-Math.sin(angle)*head;c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(from.x,from.y);c.lineTo(ex,ey);c.stroke();c.beginPath();c.moveTo(to.x,to.y);c.lineTo(ex-Math.sin(angle)*head*.45,ey+Math.cos(angle)*head*.45);c.lineTo(ex+Math.sin(angle)*head*.45,ey-Math.cos(angle)*head*.45);c.closePath();c.fill();c.restore();}
function routeCells(route){const [sx,sy]=route.start,[ex,ey]=route.end,out=[];if(sx===ex){const step=Math.sign(ey-sy);for(let y=sy;y!==ey+step;y+=step)out.push([sx,y]);}else{const step=Math.sign(ex-sx);for(let x=sx;x!==ex+step;x+=step)out.push([x,sy]);}return out;}
function goalDraw(env,g,cut,state,view){
 const {c,game}=env,used=new Set(game.IDS.flatMap(id=>game.cells(state,id).map(cell=>cell.join(',')))),outlines=[];
 for(const route of game.level.routes){if(route.solid&&cut>1.5)continue;const alpha=Math.max(.45,layerAlpha(route.z,cut)),cells=routeCells(route);c.save();c.globalAlpha=alpha;
  for(const [x,y]of cells){const z=route.z+(route.solid?1.01:.015),quad=[[x,y,z],[x+1,y,z],[x+1,y+1,z],[x,y+1,z]].map(q=>project(q,g,view)),occupied=used.has([x,y,route.z].join(','));
   if(route.solid)poly(c,quad,occupied?'#93c46d55':'#7fae5a16',occupied?'#e4f3cc':'#c3e3a4',!occupied);else{poly(c,quad,occupied?'#c46a4e55':'#9fc9cf38',occupied?'#f2b394':'#79b7c9',true);const inset=.1,inner=[[x+inset,y+inset,z],[x+1-inset,y+inset,z],[x+1-inset,y+1-inset,z],[x+inset,y+1-inset,z]].map(q=>project(q,g,view));routeOutline(c,inner,occupied?'#c46a4e':'#4c8594',env.compact?1.1:1.5);outlines.push([x,y,route.z]);}
  }
  const at=([x,y])=>project([x+.5,y+.5,route.z+(route.solid?1.03:.03)],g,view);arrow(c,at(route.start),at(route.end),route.solid?'#e9f6d6':'#4c8594',1.8);c.restore();
 }
 return outlines;
}
function wireframe(c,g,view,cut){const alpha=layerAlpha(1,cut);if(alpha<=.02)return;const corners=[[0,0],[3,0],[3,3],[0,3]];c.save();c.globalAlpha=alpha*.8;c.strokeStyle='#d4d9a5';c.lineWidth=.8;c.setLineDash([4,3]);for(const z of [1,2]){c.beginPath();corners.forEach(([x,y],i)=>{const p=project([x,y,z],g,view);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);});c.closePath();c.stroke();}for(const [x,y]of corners){const a=project([x,y,1],g,view),b=project([x,y,2],g,view);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}c.setLineDash([]);c.restore();}
function vehicle(c,p,probe){c.save();c.translate(p.x,p.y);rounded(c,-7,-5,14,9,3);c.fillStyle='#f9e8c0';c.fill();c.strokeStyle='#674c31';c.lineWidth=1;c.stroke();c.fillStyle='#557d75';c.fillRect(-3,-3,6,3);for(const x of [-4,4]){c.beginPath();c.arc(x,5,1.8,0,Math.PI*2);c.fillStyle='#6a5036';c.fill();}if(probe){c.beginPath();c.moveTo(0,-5);c.lineTo(0,-10);c.strokeStyle='#674c31';c.stroke();}c.restore();}
function routeReport(c,state,g,view,cut,trial=null){if(!state.report)return[];const crosses=[];for(const route of [{key:'upper',z:1},{key:'lower',z:0}]){const report=state.report[route.key];if(!report||layerAlpha(route.z,cut)<.5)continue;const start=route.key==='upper'?0:900,progress=trial?clamp((trial.elapsed-start)/900,0,1):1;if(progress<=0)continue;
 const height=route.key==='upper'?2.03:.03,points=(report.ok?report.route:report.visited).map(([x,y])=>project([x+.5,y+.5,height],g,view));if(!points.length)points.push(project(route.key==='upper'?[.5,1.5,height]:[1.5,.5,height],g,view));const t=progress*(points.length-1),index=Math.floor(t),next=Math.min(points.length-1,index+1),shown=points.slice(0,index+1);if(next>index)shown.push({x:points[index].x+(points[next].x-points[index].x)*(t-index),y:points[index].y+(points[next].y-points[index].y)*(t-index)});
 c.save();c.strokeStyle=report.ok?'#ffefb6':'#dc947c';c.fillStyle=c.strokeStyle;c.lineWidth=1.8;c.setLineDash(report.ok?[]:[4,4]);c.beginPath();shown.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();if(trial&&progress<1)vehicle(c,shown.at(-1),route.key==='lower');if(progress>=1){if(report.ok)for(const p of points){c.beginPath();c.arc(p.x,p.y,2.3,0,Math.PI*2);c.fill();}else{const p=points.at(-1);label(c,'×',p.x,p.y,{size:20,color:'#e89c82'});crosses.push({key:route.key,x:p.x,y:p.y});}}c.restore();}return crosses;}
function feedbackFor(game,snapshot,ui,compact){
 const state=snapshot.session.state,report=state.report,count=game.inspect(state).count,missing=game.IDS.filter(id=>!state.poses[id]);
 if(snapshot.notice)return snapshot.notice;
 if(ui.trial)return `试跑中\n${ui.trial.elapsed<900?'上层过桥':'下层过路'}`;
 if(ui.candidate){const cp=ui.candidate;let copy;if(cp.valid)copy=game.level.id==='bridge:01'?'松手放下 · 再点试跑':`可放置 · 松手安装 ${cp.id}`;else copy={overlap:`与 ${cp.conflicts[0]?.id??''} 重叠 · 松手回槽`,bounds:'伸出工作台 · 松手回槽',layer:'这层放不下 · 松手回槽',thick:'构件过厚 · 松手回槽'}[cp.reason]??'这里放不下 · 松手回槽';
  if(!compact){const orientation=snapshot.session.state.turns[cp.id]===game.level.initial.turns[cp.id]?'保持初始朝向':'使用当前朝向';copy+=`\n${orientation} · 落层「${cp.pose.z?'上':'下'}」`;}return copy;}
 if(game.complete(state))return '立交已通行';
 if(game.level.id==='bridge:01'&&report&&!report.lower.ok)return '下层入口被挡\n移回或撤销 · 再试一次';
 if(report){const summary=[report.upper.ok?'上层通':'上层未通',report.lower.ok?'下层通':'下层未通',report.count===game.IDS.length?'构件齐':'构件未齐'].join(' · ');return missing.length?`${summary}\n还差 ${missing.join('、')} · 可调整已装构件`:summary;}
 if(game.inspect(state).ok)return compact?'构件已就位 · 点击试跑':'构件已就位 · 点击试跑\n试跑将分别检查两路和构件';
 if(game.level.id==='bridge:01'&&snapshot.session.history.length===0&&!ui.teachDismissed)return '先看上层桥头\n再看下层入口';
 if(snapshot.selected&&snapshot.session.state.turns[snapshot.selected]!==game.level.initial.turns[snapshot.selected])return '转乱了 · 点转正回初始朝向';
 if(snapshot.observe==='lower')return compact?'观察下层空路 · 落层保持不变':'观察下层空路 · 落层保持不变\n落层控制构件放置高度';
 if(snapshot.observe==='upper')return compact?'观察上层桥面 · 落层保持不变':'观察上层桥面 · 落层保持不变\n落层控制构件放置高度';
 return compact?'拖入构件 · 轻点转向':'拖入构件 · 轻点转向\n'+(ui.orientationHelp??'双指翻转 · 拖空白转视角');
}
function drawBackground(c,assets,width,height){const image=assets.get('sky');if(image){const scale=Math.max(width/image.width,height/image.height);c.drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale);}else{c.fillStyle='#294a4b';c.fillRect(0,0,width,height);}}
function drawTeaching(env,layout,snapshot,ui){
 const {c,game}=env,g=layout.grid,view=ui.view??0,state=snapshot.session.state,markers=[],blockedCells=[];
 if(game.level.id==='bridge:01'&&((snapshot.session.history.length===0&&!ui.teachDismissed)||snapshot.hint?.level==='observe')){
  const upper=game.level.routes.find(route=>route.solid),at=([x,y])=>project([x+.5,y+.5,2.05],g,view);arrow(c,at(upper.start),at(upper.end),'#f1e8b9',1.8);
  for(const [key,route]of [['upper',game.level.routes.find(route=>route.solid)],['lower',game.level.routes.find(route=>!route.solid)]]){const z=key==='upper'?2.06:.06,p=project([route.start[0]+.5,route.start[1]+.5,z],g,view);c.fillStyle='#527e68';c.strokeStyle='#f2e7bd';c.lineWidth=1.4;c.beginPath();c.arc(p.x,p.y,layout.compact?5:7,0,Math.PI*2);c.fill();c.stroke();label(c,key==='upper'?'桥头':'入口',p.x+(layout.compact?12:17),p.y-(layout.compact?15:21),{size:layout.compact?9:12,color:'#f3e5b9',assets:env.assets,width:40});markers.push({key,x:p.x,y:p.y});}
 }
 if(game.level.id==='bridge:01'&&state.report&&!state.report.lower.ok){const route=game.level.routes.find(item=>!item.solid),used=new Set(game.IDS.flatMap(id=>game.cells(state,id).map(cell=>cell.join(','))));for(const [x,y]of routeCells(route))if(used.has([x,y,route.z].join(','))){const p=project([x+.5,y+.5,.08],g,view);label(c,'×',p.x,p.y,{size:layout.compact?26:34,color:'#e7a087',width:40,assets:env.assets});blockedCells.push([x,y,route.z]);}}
 return {markers,blockedCells};
}
function baseSidewalls(c,g,view){const edges=[[[0,0],[3,0]],[[3,0],[3,3]],[[3,3],[0,3]],[[0,3],[0,0]]];for(const [a,b]of edges)for(let index=0;index<3;index++){const t0=index/3,t1=(index+1)/3,x0=a[0]+(b[0]-a[0])*t0,y0=a[1]+(b[1]-a[1])*t0,x1=a[0]+(b[0]-a[0])*t1,y1=a[1]+(b[1]-a[1])*t1;poly(c,[[x0,y0,0],[x1,y1,0],[x1,y1,-.22],[x0,y0,-.22]].map(q=>project(q,g,view)),'#a87542','#76502e');}}
function drawTarget(c,layout,assets,game,snapshot,addHit,issues){
 const compact=layout.compact;for(const [id,r,name]of [['back',layout.nav.back,'back'],['menu',layout.nav.menu,'menu']]){if(!r)continue;icon(c,name,r.x+r.w/2,r.y+r.h/2,compact?20:22,'#f6e8c9');addHit(id,r);}
 pane(c,assets,layout.target.x,layout.target.y,layout.target.w,layout.target.h,{radius:compact?9:12});const emblem=assets.get('emblem');if(emblem)c.drawImage(emblem,layout.emblem.x,layout.emblem.y,layout.emblem.w,layout.emblem.h);
 const titleX=layout.target.x+(compact?52:66),countX=layout.target.x+layout.target.w-(compact?43:58),dividerX=layout.target.x+layout.target.w-(compact?82:107);
 label(c,'陨石立交',titleX,layout.target.y+(compact?16:25),{size:compact?16:23,align:'left',width:dividerX-titleX-8,assets,kind:'display',issues});
 label(c,'上层铺桥 · 下层留空',titleX,layout.target.y+(compact?33:48),{size:compact?9:12,align:'left',width:dividerX-titleX-6,assets,issues});
 c.strokeStyle='#9a7a4e';c.lineWidth=.7;c.beginPath();c.moveTo(dividerX,layout.target.y+8);c.lineTo(dividerX,layout.target.y+layout.target.h-8);c.stroke();
 label(c,'已安装',countX,layout.target.y+(compact?13:20),{size:compact?9:12,width:compact?64:88,assets,issues});
 label(c,`${game.inspect(snapshot.session.state).count} / ${game.IDS.length}`,countX,layout.target.y+(compact?32:47),{size:compact?16:24,width:compact?68:90,assets,kind:'display',issues});
}
function drawObservation(c,layout,snapshot,ui,assets,addHit){
 const o=layout.observe;label(c,'观察',o.titleCenter.x,o.titleCenter.y,{size:layout.compact?12:16,color:'#f4dfae',assets});c.strokeStyle='#d7b97d';c.lineWidth=2;c.beginPath();c.moveTo(o.track.x,o.track.y);c.lineTo(o.track.x+o.track.w,o.track.y);c.stroke();
 const names=['整体','上层','下层'];names.forEach((name,index)=>{const x=o.stops[index];c.fillStyle='#efd397';c.beginPath();c.arc(x,o.track.y,index===1?3:4,0,Math.PI*2);c.fill();label(c,name,x,o.track.y+(layout.compact?15:19),{size:layout.compact?9:12,color:'#f4dfae',assets});});
 const cut=ui.cut??(['overall','upper','lower'].indexOf(snapshot.observe)),x=o.stops[0]+(o.stops[2]-o.stops[0])*Math.max(0,Math.min(2,cut))/2;c.fillStyle='#d6c795';c.strokeStyle='#6e7e62';c.lineWidth=1.5;c.beginPath();c.arc(x,o.track.y,layout.compact?7:9,0,Math.PI*2);c.fill();c.stroke();c.beginPath();c.arc(x,o.track.y,layout.compact?4:5,0,Math.PI*2);c.stroke();addHit('observe',o.touch,{stops:o.stops,track:o.track});
}
function drawTray(env,layout,snapshot,ui,assets,addHit,issues){
 const {c,game}=env,state=snapshot.session.state,t=layout.tray;leatherPane(c,assets,t.x,t.y,t.w,t.h);pane(c,assets,t.plate.x,t.plate.y,t.plate.w,t.plate.h,{radius:8,shadow:true});const loose=game.IDS.filter(id=>!state.poses[id]),anyStraighten=loose.includes(snapshot.selected)&&!ui.drag;
 const plateCopy=`待装构件 · ${loose.length}件`;label(c,plateCopy,t.plate.x+t.plate.w/2,t.plate.y+t.plate.h/2,{size:layout.compact?10:14,width:t.plate.w-24,assets,kind:'display',issues});
 const rivets=[t.plate.x+9,t.plate.x+t.plate.w-9].map(x=>({x,y:t.plate.y+t.plate.h/2}));for(const r of rivets){c.fillStyle='#b58a4d';c.beginPath();c.arc(r.x,r.y,2,0,Math.PI*2);c.fill();c.strokeStyle='#6d4727';c.lineWidth=.6;c.stroke();}
 const labels=[],slotW=Math.min(layout.compact?80:112,(t.w-30)/Math.max(1,loose.length));loose.forEach((id,index)=>{const cx=t.x+t.w/2+(index-(loose.length-1)/2)*slotW,straighten=anyStraighten&&snapshot.selected===id,cy=straighten?t.selectedCenterY-t.selectedPieceLift:t.y+t.h*(layout.compact?.52:.51);
  if(ui.drag?.id===id||ui.bounce?.id===id){c.save();c.strokeStyle='#a68b63';c.setLineDash([4,3]);c.strokeRect(cx-slotW*.32,t.y+16,slotW*.64,t.h-27);c.setLineDash([]);c.restore();}
  else fitted(env,id,state.turns[id],cx,cy,straighten?(layout.compact?56:84):slotW-12,straighten?(layout.compact?28:40):t.h-(layout.compact?28:42),{hit:!game.complete(state)});
  const labelY=straighten?(layout.compact?435:676):t.y+t.h-(layout.compact?13:18),labelX=straighten?cx+(layout.compact?30:43):cx+slotW*.32;label(c,id,labelX,labelY,{size:layout.compact?10:14,width:24,assets,kind:'display'});labels.push(id);
  if(!anyStraighten)addHit('piece-'+id,{x:cx-slotW/2,y:t.y+10,w:slotW,h:t.h-18},{disabled:game.complete(state)});
  if(straighten){const face={...t.straighten.face,x:cx-t.straighten.face.w/2},touch={...t.straighten.touch,x:cx-t.straighten.touch.w/2};toolButton(c,assets,{face},'转正',{iconId:'tool-rotate',size:layout.compact?12:16,disabled:state.turns[id]===game.level.initial.turns[id],pressed:ui.pressed==='straighten'});addHit('straighten',touch,{disabled:state.turns[id]===game.level.initial.turns[id]||game.complete(state),face});}
 });
 if(!loose.length)label(c,'构件已全部上台',t.x+t.w/2,t.y+t.h/2,{size:layout.compact?11:16,width:t.w-30,assets});
 return {rivets,labels,plateCopy,emptyCopy:loose.length?null:'构件已全部上台'};
}
function drawHeld(env,layout,snapshot,ui){
 const drag=ui.drag;if(!drag?.last)return null;const board=layout.board,base=layout.grid,p=drag.last,pickup=drag.pickup??{y:drag.start?.y??p.y,u:base.u},span=Math.max(1,pickup.y-board.y-board.h),progress=clamp((pickup.y-p.y)/span,0,1),u=pickup.u+(base.u-pickup.u)*progress,g={...base,u,v:base.v*u/base.u,h:base.h*u/base.u};
 const pose=dragPose(p,drag.grab,drag.z,base,ui.view??0,false),anchor=project([pose.x+drag.grab[0],pose.y+drag.grab[1],pose.z+drag.grab[2]],g,ui.view??0);g.ox+=p.x-anchor.x;g.oy+=p.y-anchor.y;
 const cells=env.game.ORIENTATIONS[drag.id][snapshot.session.state.turns[drag.id]].map(cell=>({id:drag.id,c:cell.map((n,i)=>n+[pose.x,pose.y,pose.z][i])}));body(env,cells,g,ui.view??0,{ghost:true,tint:colors[drag.id]});return {id:drag.id,x:p.x,y:p.y,u};
}
function conflictScreenBounds(cp,g,view){
 const cells=[...cp.cells,...cp.conflicts.map(conflict=>conflict.cell)],points=cells.flatMap(cell=>{const out=[];for(const dx of[0,1])for(const dy of[0,1])for(const dz of[0,1])out.push(project(cell.map((n,i)=>n+[dx,dy,dz][i]),g,view));return out;}),xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
}
function drawCandidateOverlay(env,layout,ui){
 const cp=ui.candidate;if(!cp)return {overlay:false,status:null};const {c}=env,g=layout.grid,view=ui.view??0,compact=layout.compact;
 for(const conflict of cp.conflicts){const [x,y,z]=conflict.cell;routeOutline(c,[[x,y,z+1.04],[x+1,y,z+1.04],[x+1,y+1,z+1.04],[x,y+1,z+1.04]].map(q=>project(q,g,view)),'#f09a78',2);}
 const bounds=cp.valid?null:conflictScreenBounds(cp,g,view),at0=cp.valid?project([cp.pose.x+2.8,cp.pose.y-.55,cp.pose.z+1.4],g,view):{x:bounds.right+(compact?39:62),y:bounds.top+(compact?37:54)},radius=compact?9:12,board=layout.board,at={x:clamp(at0.x,board.x+radius+6,board.x+board.w-radius-6),y:clamp(at0.y,board.y+radius+6,board.y+board.h-radius-6)};c.fillStyle=cp.valid?'#426f56':'#8e3e32';c.strokeStyle='#ffe1b8';c.lineWidth=1.4;c.beginPath();c.arc(at.x,at.y,compact?9:12,0,Math.PI*2);c.fill();c.stroke();label(c,cp.valid?'✓':'×',at.x,at.y,{size:compact?13:18,color:'#fff0d2',assets:env.assets});return {overlay:true,status:cp.valid?'valid':'invalid',marker:at,bounds};
}
function drawHint(c,layout,snapshot,ui,assets,addHit){
 const hint=snapshot.hint;if(!hint)return null;const h=layout.hint;pane(c,assets,h.bounds.x,h.bounds.y,h.bounds.w,h.bounds.h,{radius:8});const compact=layout.compact;
 const titles={observe:'观察对象',relation:'解释关系',step:'具体一步'},copies={observe:'分别看上层桥头\n与下层入口。',relation:'上层要有实体连接，\n下层要保留连续空格。',step:'B 保持初始朝向，落层选「下」。\n拖到标记处。'};
 let copy=hint.copy??copies[hint.level];if(hint.level==='step'){const id=hint.action.id;copy=`${id} 保持初始朝向，落层选「${hint.action.z?'上':'下'}」。\n拖到标记处。`;}if(hint.error)copy=hint.error;if(hint.offer)copy=hint.offer==='share'?'第二次具体一步需分享解锁':'后续具体一步需广告解锁';if(hint.pending)copy='上次奖励已保留 · 继续查看';
 const textWidth=h.moreTouch.x-h.bounds.x-(compact?14:20);label(c,titles[hint.level],h.bounds.x+7,h.bounds.y+(compact?8:11),{size:compact?9:12,align:'left',width:textWidth,assets,kind:'display'});
 lines(c,copy,textWidth,compact?9:13,assets).slice(0,2).forEach((row,index)=>label(c,row,h.bounds.x+7,h.bounds.y+(compact?20:27)+index*(compact?10:15),{size:compact?9:13,align:'left',width:textWidth,assets}));
 if(hint.level!=='step'&&!hint.last){const text=hint.level==='observe'?'看关系':hint.offer==='share'?'分享解锁':hint.offer==='ad'?'广告解锁':hint.pending?'继续查看':'免费查看';toolButton(c,assets,{face:h.moreFace},text,{size:compact?9:13,pressed:ui.pressed==='hint-more'});addHit('hint-more',h.moreTouch);}
 icon(c,'close',h.closeFace.x+h.closeFace.w/2,h.closeFace.y+h.closeFace.h/2,compact?14:17,ink);addHit('hint-close',h.closeTouch);return titles[hint.level]+copy;
}
function drawMenu(c,layout,snapshot,ui,assets,addHit){const m=layout.menu;c.fillStyle='#182d2b88';c.fillRect(0,0,layout.width,layout.height);pane(c,assets,m.bounds.x,m.bounds.y,m.bounds.w,m.bounds.h,{radius:14});label(c,'菜单',m.bounds.x+m.bounds.w/2,m.bounds.y+(layout.compact?27:34),{size:layout.compact?22:28,assets,kind:'display'});
 const names=['音乐','音效','减少动态效果'],keys=['music','sound','reducedMotion'],ids=['toggle-music','toggle-sound','toggle-motion'],switches=[];m.switchRows.forEach((r,index)=>{label(c,names[index],r.x+2,r.y+r.h/2,{size:layout.compact?13:17,align:'left',width:r.w-70,assets});const on=snapshot.preferences[keys[index]],track={x:r.x+r.w-49,y:r.y+r.h/2-10,w:44,h:20};rounded(c,track.x,track.y,track.w,track.h,10);c.fillStyle=on?'#c7d5b5':'#ead9b8';c.fill();c.strokeStyle='#718065';c.lineWidth=1;c.stroke();c.fillStyle='#f6e9c9';c.beginPath();c.arc(track.x+(on?33:11),track.y+10,8,0,Math.PI*2);c.fill();c.stroke();switches.push({id:ids[index],on});addHit(ids[index],r);});
 m.actions.forEach(action=>{const primary=action.id==='continue',copy=action.id==='rules'?'玩法说明':action.id==='reset'?'重玩本关':'继续游戏';if(primary)toolButton(c,assets,{face:action},copy,{size:layout.compact?13:17,pressed:ui.pressed===action.id});else{pane(c,assets,action.x,action.y,action.w,action.h,{radius:7,shadow:false});label(c,copy,action.x+action.w/2,action.y+action.h/2,{size:layout.compact?13:17,width:action.w-12,assets,kind:'display'});}addHit(action.id,action);});return switches;
}
const guideTitles=['第 1 步 · 看清两条路','第 2 步 · 把构件装上台','第 3 步 · 全部就位后试跑'],guideCaptions=['上层连通，下层留空','拖入构件，轻点转向','构件齐全后点试跑'];
function drawGuide(c,layout,ui,assets,addHit){const g=layout.guide,page=ui.guidePage??0;c.fillStyle='#182d2b88';c.fillRect(0,0,layout.width,layout.height);pane(c,assets,g.bounds.x,g.bounds.y,g.bounds.w,g.bounds.h,{radius:14});label(c,'玩法说明',g.bounds.x+g.bounds.w/2,g.bounds.y+(layout.compact?26:34),{size:layout.compact?22:28,assets,kind:'display'});const closeSize=layout.compact?28:34,closeCx=g.closeTouch.x+g.closeTouch.w/2,closeCy=g.closeTouch.y+g.closeTouch.h/2;pane(c,assets,closeCx-closeSize/2,closeCy-closeSize/2,closeSize,closeSize,{radius:5,shadow:false});icon(c,'close',closeCx,closeCy,22,ink);addHit('guide-close',g.closeTouch);
 label(c,guideTitles[page],g.bounds.x+g.bounds.w/2,g.bounds.y+(layout.compact?63:79),{size:layout.compact?14:19,assets,kind:'display'});const image=assets.get(`guide-0${page+1}-${layout.compact?320:390}`),r=g.illustration;pane(c,assets,r.x-5,r.y-5,r.w+10,r.h+10,{radius:9,shadow:false});if(image)c.drawImage(image,r.x,r.y,r.w,r.h);addHit('guide-swipe',r);
 label(c,guideCaptions[page],g.bounds.x+g.bounds.w/2,r.y+r.h+(layout.compact?28:36),{size:layout.compact?13:17,assets});label(c,'滑动切换',g.bounds.x+10,g.dotsY,{size:layout.compact?10:13,align:'left',width:70,assets});label(c,`${page+1} / 3`,g.bounds.x+g.bounds.w-10,g.dotsY,{size:layout.compact?10:13,align:'right',width:50,assets});
 const dots=[0,1,2].map(index=>({x:g.bounds.x+g.bounds.w/2+(index-1)*14,y:g.dotsY,active:index===page}));for(const dot of dots){c.fillStyle=dot.active?'#4e7561':'#c4b28f';c.beginPath();c.arc(dot.x,dot.y,dot.active?3:2.5,0,Math.PI*2);c.fill();}toolButton(c,assets,{face:g.continue},'继续游戏',{size:layout.compact?14:18});addHit('continue',g.continue);return {image:`guide-0${page+1}-${layout.compact?320:390}`,dots,pageLabel:`${page+1} / 3`};
}
function render(c,frame,game,snapshot,ui,assets){
 const layout=createBridgeLayout(frame),hits=[],surfaces=[],textIssues=[],parts={sky:true,emblem:true,targetDivider:true,workbenchRims:3,upperRoute:true,lowerRoute:true,stitches:true,receipt:false},state=snapshot.session.state,compact=layout.compact;
 const addHit=(id,r,extra={})=>hits.push({id,...r,...extra,disabled:ui.trial?true:extra.disabled}),env={c,game,surfaces,compact,assets};drawBackground(c,assets,frame.width,frame.height);
 if(ui.screen==='route'){
  pane(c,assets,24,frame.height/2-150,frame.width-48,300,{radius:14});label(c,'陨石立交 · 专项练习',frame.width/2,frame.height/2-105,{size:compact?20:26,assets,kind:'display'});label(c,'选择一关继续',frame.width/2,frame.height/2-70,{size:compact?12:16,assets});
  for(const [index,id]of ['bridge:01','bridge:04'].entries()){const r={x:frame.width/2-(compact?110:130),y:frame.height/2-35+index*58,w:compact?220:260,h:48};toolButton(c,assets,{face:r},id==='bridge:01'?'B01 · 双层第一眼':'B04 · 三件初会',{size:compact?13:17});addHit('enter-'+id,r);}return {hits,surfaces,layout,parts,textIssues};
 }
 drawTarget(c,layout,assets,game,snapshot,addHit,textIssues);const b=layout.board;pane(c,assets,b.x,b.y,b.w,b.h,{radius:11,fill:'#d8bd83'});rounded(c,b.x+3,b.y+3,b.w-6,b.h-6,9);c.fillStyle='#315f55';c.fill();c.strokeStyle='#f2d89e';c.lineWidth=1;c.stroke();rounded(c,b.x+6,b.y+6,b.w-12,b.h-12,7);c.strokeStyle='#1f4b45';c.stroke();
 drawObservation(c,layout,snapshot,ui,assets,addHit);label(c,'上层实桥 → 东',b.x+12,b.y+(compact?62:88),{size:compact?12:16,align:'left',color:'#f0dfae',width:150,assets});label(c,'下层空路 ↓ 南',b.x+12,b.y+(compact?193:318),{size:compact?12:16,align:'left',color:'#d6e5cf',width:150,assets});
 const g=layout.grid,view=ui.view??0,cut=ui.cut??0;baseSidewalls(c,g,view);for(let x=0;x<3;x++)for(let y=0;y<3;y++)poly(c,[[x,y,0],[x+1,y,0],[x+1,y+1,0],[x,y+1,0]].map(q=>project(q,g,view)),'#e6c78f','#9b7748');
 if(assets.get('paper')){c.save();c.beginPath();[[0,0,0],[3,0,0],[3,3,0],[0,3,0]].map(q=>project(q,g,view)).forEach((p,index)=>index?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.clip();c.globalAlpha=.13;c.drawImage(assets.get('paper'),b.x,b.y,b.w,b.h);c.restore();}const hollowRouteBorders=goalDraw(env,g,cut,state,view);wireframe(c,g,view,cut);
 const items=game.IDS.filter(id=>id!==ui.drag?.id&&id!==ui.bounce?.id).flatMap(id=>game.cells(state,id).map(cell=>({id,c:cell})));body(env,items,g,view,{hit:!game.complete(state)&&!ui.panel&&!ui.trial,cut});const failureCrosses=routeReport(c,state,g,view,cut,ui.trial);
 let hintGhost=null;if(snapshot.hint?.level==='step'){const action=snapshot.hint.action,id=action.id,turn=snapshot.hint.turn,cs=game.ORIENTATIONS[id][turn].map(cell=>({id,c:cell.map((n,i)=>n+[action.x,action.y,action.z][i])}));body(env,cs,g,view,{ghost:true,tint:'#d8d6b4'});const at=project([action.x+1.8,action.y+.5,action.z+1],g,view);label(c,id,at.x,at.y,{size:compact?13:18,color:'#f2e4b8',assets});hintGhost={id,pose:{x:action.x,y:action.y,z:action.z}};}
 if(ui.candidate){const cp=ui.candidate;for(const conflict of cp.conflicts){const [x,y,z]=conflict.cell;poly(c,[[x,y,z+1.02],[x+1,y,z+1.02],[x+1,y+1,z+1.02],[x,y+1,z+1.02]].map(q=>project(q,g,view)),'#d4857044','#ffb5a1',true);}body(env,cp.cells.map(cell=>({id:cp.id,c:cell})),g,view,{ghost:true,tint:cp.valid?'#a5c386':'#d48570'});parts.conflictCells=cp.conflicts;}else parts.conflictCells=[];
 const teaching=drawTeaching(env,layout,snapshot,ui);
 label(c,'落层',layout.layers[0].face.x-(compact?30:34),layout.layers[0].face.y+layout.layers[0].face.h/2,{size:compact?12:16,color:'#f0dfae',width:40,assets});for(const layer of layout.layers){const selected=snapshot.layer===layer.value,disabled=game.complete(state);c.save();c.globalAlpha=disabled?.45:1;pane(c,assets,layer.face.x,layer.face.y,layer.face.w,layer.face.h,{radius:6,shadow:false,fill:selected?'#c7d0a8':'#f0dfad',textureAlpha:selected?.22:.82});if(selected){rounded(c,layer.face.x+1,layer.face.y+1,layer.face.w-2,layer.face.h-2,5);c.strokeStyle='#6f7f57';c.lineWidth=2;c.stroke();}label(c,layer.value?'上':'下',layer.face.x+layer.face.w/2,layer.face.y+layer.face.h/2,{size:compact?13:17,width:layer.face.w-4,assets,color:selected?'#355a4c':ink});c.restore();addHit(layer.id,layer.touch,{disabled});}
 const feedback=feedbackFor(game,snapshot,ui,compact),hintCopy=drawHint(c,layout,snapshot,ui,assets,addHit);if(!hintCopy){pane(c,assets,layout.feedback.x,layout.feedback.y,layout.feedback.w,layout.feedback.h,{radius:7,shadow:true});const rows=feedback.split('\n');rows.forEach((row,index)=>label(c,row,layout.feedback.x+layout.feedback.w/2,layout.feedback.y+layout.feedback.h/2+(index-(rows.length-1)/2)*(compact?11:16),{size:compact?10:14,width:layout.feedback.w-20,assets,issues:textIssues}));const closeRect={x:layout.feedback.x+layout.feedback.w-30,y:layout.feedback.y,w:30,h:layout.feedback.h};
  if(game.level.id==='bridge:01'&&(snapshot.session.history.length===0||ui.candidate)&&!ui.teachDismissed){icon(c,'close',closeRect.x+closeRect.w/2,closeRect.y+closeRect.h/2,12,ink);addHit('clear-teach',closeRect);}
  else if(game.level.id==='bridge:01'&&snapshot.selected&&!state.poses[snapshot.selected]&&!ui.candidate){icon(c,'close',closeRect.x+closeRect.w/2,closeRect.y+closeRect.h/2,12,ink);addHit('clear-selection',closeRect);}}
 const tray=drawTray(env,layout,snapshot,ui,assets,addHit,textIssues),complete=game.complete(state)&&!ui.trial,report=ui.trial?null:state.report?[!!state.report.upper.ok,!!state.report.lower.ok,state.report.count===game.IDS.length]:null,ready=game.inspect(state).ok&&!complete&&!ui.trial;
 leatherPane(c,assets,layout.tools.x,layout.tools.y,layout.tools.w,layout.tools.h,{inner:false});const toolFontSize=compact?14:19;
 for(const button of layout.tools.buttons){const isExit=button.id==='trial'&&complete,id=isExit?'exit':button.id,text=isExit?(ui.exitLabel??'返回练习'):button.id==='undo'?'撤销':button.id==='hint'?'提示':'试跑',disabled=!isExit&&(!!ui.drag||!!ui.trial||button.id==='undo'&&(snapshot.session.history.length===0||complete)||button.id==='hint'&&complete);toolButton(c,assets,button,text,{disabled,pressed:ui.pressed===id,iconId:button.id==='undo'?'tool-undo':button.id==='hint'?'tool-hint':null,play:button.id==='trial'&&!isExit,size:toolFontSize});addHit(id,button.touch,{disabled,face:button.face});}
 const heldPiece=drawHeld(env,layout,snapshot,ui),candidateOverlay=drawCandidateOverlay(env,layout,ui);
 if(complete){parts.receipt=true;const r=layout.receipt;pane(c,assets,r.x,r.y,r.w,r.h,{radius:12});label(c,'立交已通行',r.x+r.w/2,r.y+(compact?22:32),{size:compact?20:28,assets,kind:'display'});c.strokeStyle='#b79a6c';c.beginPath();c.moveTo(r.x+14,r.y+(compact?35:50));c.lineTo(r.x+r.w-14,r.y+(compact?35:50));c.stroke();const rows=['上层实桥 · 通','下层空路 · 通',`构件 ${game.IDS.length}/${game.IDS.length} · 齐`];rows.forEach((row,index)=>{const y=r.y+(compact?51:76)+index*(compact?17:25);label(c,'✓',r.x+(compact?49:59),y,{size:compact?13:18,color:teal,assets,kind:'display'});label(c,row,r.x+(compact?66:76),y,{size:compact?12:17,align:'left',width:r.w-80,assets});});}
 let switches=null,guide=null;if(ui.panel==='menu'){hits.length=0;surfaces.length=0;switches=(ui.drawMenu??drawMenu)(c,layout,snapshot,ui,assets,addHit);}else if(ui.panel==='guide'){hits.length=0;surfaces.length=0;guide=drawGuide(c,layout,ui,assets,addHit);}
 Object.assign(parts,{conflictBounds:candidateOverlay.bounds??null,candidateMarker:candidateOverlay.marker??null,hollowRouteStroke:'#4c8594',hollowRouteInset:.1,hollowRouteBorders,layerFills:{selected:'#c7d0a8',unselected:'#f0dfad'},layerTextureAlpha:.22,selectedLayer:snapshot.layer,conflictOverlay:candidateOverlay.overlay,candidateStatus:candidateOverlay.status,failureCrosses,toolBase:true,trayDoubleBorder:true,workbenchSidewall:true,toolFontSize,menuSecondary:ui.panel==='menu'?'paper':null,guideCloseFrame:ui.panel==='guide',teachMarkers:teaching.markers,blockedCells:teaching.blockedCells,heldPiece,trayRivets:tray.rivets,pieceLabels:tray.labels,trayPlateCopy:tray.plateCopy,trayEmptyCopy:tray.emptyCopy,feedback,hintCopy,hintGhost,report,ready,straighten:hits.some(hit=>hit.id==='straighten'),switches,guideImage:guide?.image??null,guideDots:guide?.dots??null,pageLabel:guide?.pageLabel??null,upperRoute:cut<=1.5,lowerSection:cut>1.5?'flat':'solid',trial:ui.trial?{phase:ui.trial.elapsed<900?'upper':ui.trial.elapsed<1800?'lower':'done',elapsed:ui.trial.elapsed}:null});
 return {hits,surfaces,layout,parts,textIssues};
}
module.exports={render,inside};
