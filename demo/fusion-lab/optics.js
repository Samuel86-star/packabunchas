import {PIECES, polygonArea, polygonsOverlap, pointInPolygon, contained} from './window.js';
export {PIECES, polygonArea, polygonsOverlap};
export const SCALE=36, FRAME={x:108,y:96,w:144,h:144}, WORKSPACE={x:10,y:55,w:340,h:570};
const EPS=1e-7, colors=['#ceb984','#d5a18b','#b8bc94','#c69c96','#bcb4a8','#ddc99e','#acbcb0'];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],norm=q=>((q%8)+8)%8;
const world=([x,y])=>[FRAME.x+x*SCALE,FRAME.y+y*SCALE];
export const SOURCE={point:world([0,.8]),direction:[1,0]};
export const RECEIVERS=[{id:'A',point:world([.8,2.5]),radius:4},{id:'B',point:world([0,3.2]),radius:4}];
// Edge numbers refer to the physical vertices, so they move with the plate.
export const SILVER={p0:[2],p5:[0]};
export function transform(piece,pose,p){let x=(p[0]-piece.center[0])*SCALE,y=(p[1]-piece.center[1])*SCALE;if(pose.flip)x=-x;const a=norm(pose.q)*Math.PI/4;return [pose.x+x*Math.cos(a)-y*Math.sin(a),pose.y+x*Math.sin(a)+y*Math.cos(a)];}
export function polygon(state,id){const p=PIECES.find(p=>p.id===id);return p.vertices.map(v=>transform(p,state.pieces[id],v));}
export function silverEdges(state){return PIECES.flatMap(p=>(SILVER[p.id]||[]).map(i=>({id:`${p.id}:${i}`,a:transform(p,state.pieces[p.id],p.vertices[i]),b:transform(p,state.pieces[p.id],p.vertices[(i+1)%p.vertices.length])})));}
export function validGeometry(state){const polys=PIECES.map(p=>polygon(state,p.id));return polys.every(p=>contained(p,WORKSPACE))&&polys.every((p,i)=>polys.slice(i+1).every(q=>!polygonsOverlap(p,q)));}
export function covers(state){return validGeometry(state)&&PIECES.every(p=>contained(polygon(state,p.id),FRAME))&&Math.abs(PIECES.reduce((a,p)=>a+polygonArea(polygon(state,p.id)),0)-FRAME.w*FRAME.h)<.001;}
function segmentDistance(p,a,b){const v=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),v)/dot(v,v)));return Math.hypot(p[0]-a[0]-t*v[0],p[1]-a[1]-t*v[1]);}
// Deterministic optical contract: zero-width silver segments, other material is
// transparent. Hitting a silver endpoint or travelling along silver stops with
// a diagnostic (never chooses an arbitrary reflected branch). Coincident
// collinear segments reflect once. Repeated position+direction is a loop.
export function traceRay({origin=SOURCE.point,direction=SOURCE.direction,mirrors=[],receivers=RECEIVERS,bounds=FRAME,maxBounces=32}={}){
 let pos=[...origin],d=[...direction],len=Math.hypot(...d);if(!Number.isFinite(len)||len<EPS)return {segments:[],hit:[],reason:'invalid',reflections:0};d=d.map(v=>v/len);
 const segments=[],hit=new Set(),seen=new Set();let reflections=0;
 const append=(end,event,edges=[])=>{for(const r of receivers)if(segmentDistance(r.point,pos,end)<=r.radius+EPS)hit.add(r.id);segments.push({from:[...pos],to:end,event,edges});};
 for(let bounce=0;bounce<=maxBounces;bounce++){
  const key=[...pos,...d].map(v=>Math.round(v*1e6)).join(',');if(seen.has(key))return {segments,hit:[...hit],reason:'loop',reflections};seen.add(key);
  const exits=[];for(const [axis,value] of [[0,bounds.x],[0,bounds.x+bounds.w],[1,bounds.y],[1,bounds.y+bounds.h]]){if(Math.abs(d[axis])<EPS)continue;const t=(value-pos[axis])/d[axis],q=[pos[0]+t*d[0],pos[1]+t*d[1]];if(t>EPS&&q[0]>=bounds.x-EPS&&q[0]<=bounds.x+bounds.w+EPS&&q[1]>=bounds.y-EPS&&q[1]<=bounds.y+bounds.h+EPS)exits.push(t);}
  // At an outward-facing boundary there is no forward interior ray.
  const probe=[pos[0]+d[0]*1e-5,pos[1]+d[1]*1e-5];if(!contained([probe],bounds)||!exits.length)return {segments,hit:[...hit],reason:'exit',reflections};
  const exit=Math.min(...exits),events=[];
  for(const e of mirrors){const v=sub(e.b,e.a),r=sub(e.a,pos),den=cross(d,v);if(Math.abs(den)<EPS){if(Math.abs(cross(r,d))<EPS){const ts=[dot(sub(e.a,pos),d),dot(sub(e.b,pos),d)].sort((a,b)=>a-b);if(ts[1]>EPS)events.push({t:Math.max(EPS*2,ts[0]),u:0,e,grazing:true});}continue;}const t=cross(r,v)/den,u=cross(r,d)/den;if(t>EPS&&u>=-EPS&&u<=1+EPS&&t<=exit+EPS)events.push({t,u,e});}
  events.sort((a,b)=>a.t-b.t||a.e.id.localeCompare(b.e.id));const event=events[0];
  if(!event||event.t>exit+EPS){append([pos[0]+exit*d[0],pos[1]+exit*d[1]],'exit');return {segments,hit:[...hit],reason:'exit',reflections};}
  const together=events.filter(e=>Math.abs(e.t-event.t)<1e-6),end=[pos[0]+event.t*d[0],pos[1]+event.t*d[1]],edgeIds=together.map(e=>e.e.id);
  if(together.some(e=>e.grazing)){append(end,'grazing',edgeIds);return {segments,hit:[...hit],reason:'grazing',reflections};}
  const v=sub(event.e.b,event.e.a);
  if(together.some(e=>e.u<EPS||e.u>1-EPS||Math.abs(cross(v,sub(e.e.b,e.e.a)))>EPS)){append(end,'vertex',edgeIds);return {segments,hit:[...hit],reason:'vertex',reflections};}
  append(end,'reflect',edgeIds);const l=Math.hypot(...v),tangent=v.map(x=>x/l),projection=dot(d,tangent);d=[2*projection*tangent[0]-d[0],2*projection*tangent[1]-d[1]];pos=end;reflections++;
 }
 return {segments,hit:[...hit],reason:'limit',reflections};
}
export const lightReport=state=>traceRay({mirrors:silverEdges(state)});
export function create(){const poses=[[65,415,2,false],[210,410,0,false],[285,540,2,false],[175,550,4,false],[72,550,2,false],[310,160,2,false],[45,220,0,true]];return {pieces:Object.fromEntries(PIECES.map((p,i)=>[p.id,{x:poses[i][0],y:poses[i][1],q:poses[i][2],flip:poses[i][3]}])),report:null,cursor:0};}
const reasons={exit:'光线离开窗框',vertex:'命中银边顶点，需移开擦角',grazing:'沿银边擦行，需调整',loop:'光路闭环',limit:'反射次数上限，未完成',invalid:'灯源方向无效'};
export function reduce(state,action){const fail=message=>({state,message});if(!action||typeof action!=='object')return fail('请选择透光板。');
 if(action.type==='test'){const report=lightReport(state);return {state:{...state,report,cursor:report.segments.length},message:`${covers(state)?'窗框已满':'窗框未满'} · ${report.hit.length}/2接收点 · ${reasons[report.reason]}`};}
 if(action.type==='report-step'){if(!state.report||!Number.isInteger(action.delta))return fail('请先试照。');const cursor=Math.max(0,Math.min(state.report.segments.length,state.cursor+action.delta));if(cursor===state.cursor)return fail('已到光路端点。');return {state:{...state,cursor},history:false,message:`展示第${cursor}/${state.report.segments.length}段光路。`};}
 if(!['move','rotate','flip'].includes(action.type)||!Object.hasOwn(state.pieces,action.id))return fail('先选一块板。');const next=structuredClone(state),p=next.pieces[action.id];
 if(action.type==='move'){if(!Number.isFinite(action.x)||!Number.isFinite(action.y)||Math.hypot(action.x-p.x,action.y-p.y)<EPS)return fail('落点未改变。');p.x=action.x;p.y=action.y;}else if(action.type==='rotate'){const steps=action.steps??2;if(!Number.isInteger(steps)||norm(steps)===0)return fail('每次转动45°或90°。');p.q=norm(p.q+steps);}else p.flip=!p.flip;
 if(!validGeometry(next))return fail('透光板相交或越过纸台，请先移到空处。');next.report=null;next.cursor=0;return {state:next,message:'板与银边一起调整；重新试照可看真实光路。'};
}
export function complete(state){if(!state.report||!covers(state))return false;const r=lightReport(state);return r.reason==='exit'&&RECEIVERS.every(p=>r.hit.includes(p.id));}
export const solvedPieces=Object.fromEntries(PIECES.map(p=>[p.id,{x:FRAME.x+p.center[0]*SCALE,y:FRAME.y+p.center[1]*SCALE,q:0,flip:false}]));
export const counterexample={pieces:Object.fromEntries(PIECES.map(p=>[p.id,{...solvedPieces[p.id],x:2*FRAME.x+FRAME.w-solvedPieces[p.id].x,flip:true}])),report:null,cursor:0};
// Legal geometry, not a reducer shortcut. Tests and browser play these actions.
export const solution=[{type:'move',id:'p0',x:90,y:330},{type:'rotate',id:'p0',steps:-2},{type:'move',id:'p0',...{x:solvedPieces.p0.x,y:solvedPieces.p0.y}},{type:'move',id:'p1',x:solvedPieces.p1.x,y:solvedPieces.p1.y},...['p2','p3','p4','p5'].flatMap(id=>[{type:'rotate',id,steps:-create().pieces[id].q},{type:'move',id,x:solvedPieces[id].x,y:solvedPieces[id].y}]),{type:'flip',id:'p6'},{type:'move',id:'p6',x:solvedPieces.p6.x,y:solvedPieces.p6.y},{type:'test'}];
function path(ctx,p){ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();}
function text(ctx,s,x,y,size=12,color='#654e39'){ctx.font=`${size}px Journal, serif`;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';const m=ctx.measureText(s);ctx.fillText(s,x,y+((m.actualBoundingBoxAscent||size*.75)-(m.actualBoundingBoxDescent||size*.15))/2);}
export function pieceHit(state,id,x,y){const poly=polygon(state,id);if(pointInPolygon([x,y],poly))return true;if(PIECES.some(p=>p.id!==id&&pointInPolygon([x,y],polygon(state,p.id))))return false;const pose=state.pieces[id];return Math.abs(x-pose.x)<=27&&Math.abs(y-pose.y)<=27;}
function snap(state,id,x,y){const next=structuredClone(state);next.pieces[id].x=x;next.pieces[id].y=y;const poly=polygon(next,id),candidates=[];for(const a of poly){const b=[FRAME.x+Math.round((a[0]-FRAME.x)/(SCALE/2))*SCALE/2,FRAME.y+Math.round((a[1]-FRAME.y)/(SCALE/2))*SCALE/2];if(contained(poly,{x:FRAME.x-12,y:FRAME.y-12,w:FRAME.w+24,h:FRAME.h+24})&&Math.hypot(b[0]-a[0],b[1]-a[1])<10)candidates.push([x+b[0]-a[0],y+b[1]-a[1]]);for(const other of PIECES.filter(p=>p.id!==id))for(const b of polygon(state,other.id))if(contained(poly,{x:FRAME.x-12,y:FRAME.y-12,w:FRAME.w+24,h:FRAME.h+24})&&Math.hypot(b[0]-a[0],b[1]-a[1])<10)candidates.push([x+b[0]-a[0],y+b[1]-a[1]]);}
 candidates.sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y));for(const [xx,yy] of candidates)if(reduce(state,{type:'move',id,x:xx,y:yy}).state!==state)return [xx,yy];return [x,y];}
function draw(ctx,state,{selected}={}){ctx.save();ctx.fillStyle='rgba(240,225,193,.8)';ctx.strokeStyle='#b79b72';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(WORKSPACE.x,WORKSPACE.y,WORKSPACE.w,WORKSPACE.h,12);ctx.fill();ctx.stroke();text(ctx,'七片填窗 · 两处受光',180,27,16);text(ctx,'粗银边反射；细边与板面都透光',180,46,11);
 ctx.fillStyle='#f5e8c7';ctx.fillRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);ctx.strokeStyle='#8d6b47';ctx.lineWidth=5;ctx.strokeRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);text(ctx,'窗框',180,75,12);
 const hits=[];for(const [i,p] of PIECES.entries()){const poly=polygon(state,p.id),pose=state.pieces[p.id];path(ctx,poly);ctx.fillStyle=colors[i];ctx.globalAlpha=.87;ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=selected===p.id?'#754c2e':'#937855';ctx.lineWidth=selected===p.id?3:1;ctx.stroke();text(ctx,String(i+1),pose.x,pose.y,11);
 const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;hits.push({id:p.id,x:Math.min(x,pose.x-27),y:Math.min(y,pose.y-27),w:Math.max(x+w,pose.x+27)-Math.min(x,pose.x-27),h:Math.max(y+h,pose.y+27)-Math.min(y,pose.y-27),contains:(x,y)=>pieceHit(state,p.id,x,y)});}
 for(const e of silverEdges(state)){ctx.beginPath();ctx.moveTo(...e.a);ctx.lineTo(...e.b);ctx.strokeStyle='#665f55';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#f8f0da';ctx.lineWidth=2;ctx.stroke();}
 ctx.fillStyle='#a47b3f';ctx.beginPath();ctx.arc(80,SOURCE.point[1],10,0,Math.PI*2);ctx.fill();text(ctx,'灯',80,SOURCE.point[1],11,'#fff1ce');ctx.strokeStyle='#b38b42';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(91,SOURCE.point[1]);ctx.lineTo(...SOURCE.point);ctx.stroke();
 const shownHit=new Set();if(state.report)for(const segment of state.report.segments.slice(0,state.cursor))for(const r of RECEIVERS)if(segmentDistance(r.point,segment.from,segment.to)<=r.radius+EPS)shownHit.add(r.id);
 for(const r of RECEIVERS){const lit=shownHit.has(r.id);ctx.beginPath();ctx.arc(...r.point,6,0,Math.PI*2);ctx.fillStyle=lit?'#c99335':'#f8edcf';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#8c6841';ctx.stroke();text(ctx,r.id,r.point[0]+(r.id==='B'?-16:15),r.point[1],12);}
 if(state.report){ctx.strokeStyle='#aa662c';ctx.lineWidth=2.5;for(const segment of state.report.segments.slice(0,state.cursor)){ctx.beginPath();ctx.moveTo(...segment.from);ctx.lineTo(...segment.to);ctx.stroke();ctx.beginPath();ctx.arc(...segment.to,3,0,Math.PI*2);ctx.fillStyle='#a8642f';ctx.fill();}text(ctx,`${state.cursor}/${state.report.segments.length}段 · 当前${shownHit.size}/2受光`,180,265,12);text(ctx,state.cursor===state.report.segments.length?reasons[state.report.reason]:`逐段查看 · 最终${state.report.hit.length}/2受光`,180,285,11);}
 else{text(ctx,'先预测银边会把光转向哪里，再试照',180,265,12);text(ctx,'接收点 A、B 透光，不截断光束',180,285,11);}
 text(ctx,selected?`已选第${Number(selected.slice(1))+1}片 · 拖动或点空处放下`:'材料台 · 拖动板；也可先选再点空处',180,642,12);ctx.restore();return hits;}
export const game={id:'optics',title:'七巧折光台',kicker:'真实七巧几何 × 银边反射 × 双点受光',goal:'七片无重叠填满窗框，并让真实光路经过 A、B。',height:665,create,reduce,complete,solution,draw,finish:'外形与光路一起成立，两处都收到了星光。',instructions:['七块标准七巧板可平移、转45°/90°与翻面；粗银边跟着实体边一起移动。','板面和细边透光。试照逐段看光路，A、B是透光接收点；填满仍可能不通光。','银边顶点命中与沿边擦行会停下报告；闭环不算完成。靠近半格顶点轻吸附，免费撤销重试。'],controls(state,selected){return [{id:'test',label:'试照 · 检查光路',action:{type:'test'}},{id:'rotate',label:'↻ 转90°',action:{type:'rotate',id:selected,steps:2},disabled:!state.pieces[selected]},{id:'rotate-back',label:'↺ 转90°',action:{type:'rotate',id:selected,steps:-2},disabled:!state.pieces[selected]},{id:'rotate45',label:'↻ 转45°',action:{type:'rotate',id:selected,steps:1},disabled:!state.pieces[selected]},{id:'flip',label:'↔ 翻面',action:{type:'flip',id:selected},disabled:!state.pieces[selected]},...(state.report?[{id:'prev',label:'上一段光路',action:{type:'report-step',delta:-1},disabled:state.cursor===0},{id:'next',label:'下一段光路',action:{type:'report-step',delta:1},disabled:state.cursor===state.report.segments.length}]:[])].map(c=>({...c,quick:false}));},pointer(state,{selected,hit,from,to,drag}){if(!drag&&hit)return {selected:hit};const id=drag?(hit||selected):selected;if(!state.pieces[id])return {selected};const p=state.pieces[id],[x,y]=snap(state,id,...(drag?[p.x+to.x-from.x,p.y+to.y-from.y]:[to.x,to.y]));return {selected:id,action:{type:'move',id,x,y}};},status(state){return `${covers(state)?'窗框已满':'窗框未满'} · ${state.report?`${state.report.hit.length}/2受光 · ${reasons[state.report.reason]}`:'尚未试照'}`;},hint(){return '反射遵守入射角等于反射角。观察大三角与小三角的粗银边，试着预测光线转弯后的方向。';},describe(state){return {frame:FRAME,workspace:WORKSPACE,source:SOURCE,receivers:RECEIVERS,silver:silverEdges(state),polygons:Object.fromEntries(PIECES.map(p=>[p.id,polygon(state,p.id)])),opticalRules:{vertex:'stop',grazing:'stop',loop:'reject',otherMaterial:'transparent'}};}};
