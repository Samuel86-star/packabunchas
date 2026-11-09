// Authored fusion experiment: exact seven tangram pieces, rigid picture joins,
// selected-cell finite stamps, and a physical transfer aperture. No stage flags.
import {PIECES, JOINS, polygonArea, polygonsOverlap, pointInPolygon, contained} from './window.js';
export {PIECES, JOINS, polygonArea, polygonsOverlap, pointInPolygon};
export const SCALE=26;
export const FRAME={x:128,y:185,w:104,h:104};
export const WORKSPACE={x:16,y:140,w:328,h:695};
export const APERTURE={x:150,y:375,w:60,h:20};
export const OBSTACLES=[{x:16,y:375,w:134,h:20},{x:210,y:375,w:134,h:20}];
const EPS=1e-7, COLORS=['#c8b17b','#d6a089','#b3b58d','#bb9290','#b4aaa9','#d9c294','#a9b5b0'];
export const TARGET_PATCH=['blue','red','red'];
const PATCH_JOINS=JOINS.filter(j=>j.a==='p3'||j.b==='p3');
const norm=q=>((q%4)+4)%4;
function turn([x,y],q){for(let n=norm(q);n--;) [x,y]=[-y,x];return [x,y];}
function project(piece,pose,p){let v=[(p[0]-piece.center[0])*SCALE,(p[1]-piece.center[1])*SCALE];if(pose.flip)v[0]=-v[0];v=turn(v,pose.q);return [pose.x+v[0],pose.y+v[1]];}
export function polygon(state,id){const p=PIECES.find(p=>p.id===id);return p.vertices.map(v=>project(p,state.pieces[id],v));}
const rectPoly=r=>[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]];
export function groupMembers(state,id){return state.groups.find(g=>g.includes(id))||[];}
export function edgeColor(state,join,id){const i=PATCH_JOINS.indexOf(join);return i>=0?(id==='p3'?state.patch[i]:TARGET_PATCH[i]):JOINS.indexOf(join)%2?'red':'blue';}
export function correctJoin(state,join){const a=state.pieces[join.a],b=state.pieces[join.b];if(a.q!==b.q||a.flip!==b.flip||edgeColor(state,join,join.a)!==edgeColor(state,join,join.b))return false;const pa=PIECES.find(p=>p.id===join.a),pb=PIECES.find(p=>p.id===join.b);return join.edge.every(v=>{const x=project(pa,a,v),y=project(pb,b,v);return Math.hypot(x[0]-y[0],x[1]-y[1])<1e-5;});}
function merge(state){for(const j of JOINS)if(correctJoin(state,j)){const a=state.groups.findIndex(g=>g.includes(j.a)),b=state.groups.findIndex(g=>g.includes(j.b));if(a!==b){state.groups[a].push(...state.groups[b]);state.groups.splice(b,1);}}}
export function create(){const poses=[[70,485,1,false],[175,468,0,false],[285,470,0,false],[70,635,0,false],[175,625,0,false],[285,615,0,false],[175,760,0,true]];return {pieces:Object.fromEntries(PIECES.map((p,i)=>[p.id,{x:poses[i][0],y:poses[i][1],q:poses[i][2],flip:poses[i][3]}])),groups:PIECES.map(p=>[p.id]),patch:['red','blue','blue'],tools:{swap:1,copy:1},stamp:null,source:null};}
export function validGeometry(state){const polys=PIECES.map(p=>polygon(state,p.id));return polys.every(p=>contained(p,WORKSPACE)&&OBSTACLES.every(o=>!polygonsOverlap(p,rectPoly(o))))&&polys.every((p,i)=>polys.slice(i+1).every(q=>!polygonsOverlap(p,q)));}
function hull(points){const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const lo=[],hi=[];for(const p of sorted){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}for(const p of sorted.toReversed()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}return lo.slice(0,-1).concat(hi.slice(0,-1));}
// The convex hull of a convex piece at both endpoints is its exact translation
// sweep, so a long touch drag cannot tunnel through the bulkhead or another piece.
export function clearTranslation(state,ids,dx,dy){const fixed=PIECES.filter(p=>!ids.includes(p.id)).map(p=>polygon(state,p.id)).concat(OBSTACLES.map(rectPoly));return ids.every(id=>{const p=polygon(state,id),sweep=hull([...p,...p.map(([x,y])=>[x+dx,y+dy])]);return contained(sweep,WORKSPACE)&&fixed.every(q=>!polygonsOverlap(sweep,q));});}
function distanceToPoly([x,y],poly){if(pointInPolygon([x,y],poly))return 0;return Math.min(...poly.map((a,i)=>{const b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);}));}
// Turning/turning over uses the visible circular clearance jig: its full swept
// disk must be free. Conservative for polygon rotation, explicit rather than
// checking endpoints and allowing a wing to pass through a wall.
export function turningClearance(state,ids,pivot){const radius=Math.max(...ids.flatMap(id=>polygon(state,id).map(p=>Math.hypot(p[0]-pivot[0],p[1]-pivot[1]))));const [x,y]=pivot;if(x-radius<WORKSPACE.x-EPS||x+radius>WORKSPACE.x+WORKSPACE.w+EPS||y-radius<WORKSPACE.y-EPS||y+radius>WORKSPACE.y+WORKSPACE.h+EPS)return false;return OBSTACLES.map(rectPoly).concat(PIECES.filter(p=>!ids.includes(p.id)).map(p=>polygon(state,p.id))).every(p=>distanceToPoly(pivot,p)>=radius-EPS);}
export function reduce(state,action){const fail=message=>({state,message});if(!action||typeof action!=='object')return fail('先选择一片星图。');
  if(action.type==='stamp'){if(!['swap','copy',null].includes(action.tool)||action.tool&&!state.tools[action.tool])return fail('印章已用完；撤销可恢复。');if(state.stamp===action.tool&&state.source===null)return fail('已选择这枚印章。');return {state:{...state,stamp:action.tool,source:null},message:action.tool?'依次点选来源格与目标格。':'已收起印章。'};}
  if(action.type==='cell'){if(!Number.isInteger(action.index)||action.index<0||action.index>2||!state.stamp)return fail('先选交换或复制印章。');if(state.source===null)return {state:{...state,source:action.index},message:'再点目标格；点同格可取消来源。'};if(state.source===action.index)return {state:{...state,source:null},message:'已取消来源。'};return reduce(state,{type:'pattern',tool:state.stamp,from:state.source,to:action.index});}
  if(action.type==='pattern'){const {tool,from,to}=action;if(!['swap','copy'].includes(tool)||!state.tools[tool]||![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<3)||from===to)return fail('需要不同的来源格与目标格，且印章仍有次数。');const next=structuredClone(state);if(tool==='swap')[next.patch[from],next.patch[to]]=[next.patch[to],next.patch[from]];else next.patch[to]=next.patch[from];next.tools[tool]--;next.stamp=null;next.source=null;merge(next);return {state:next,message:'印纹已改变；接边同色且星图吻合就会自动合组。'};}
  if(!['move','rotate','flip'].includes(action.type)||!Object.hasOwn(state.pieces,action.id))return fail('请选择星图片。');const ids=groupMembers(state,action.id),next=structuredClone(state);const pivot=ids.reduce((c,id)=>[c[0]+state.pieces[id].x/ids.length,c[1]+state.pieces[id].y/ids.length],[0,0]);
  if(action.type==='move'){if(!Number.isFinite(action.x)||!Number.isFinite(action.y))return fail('落点无效。');const p=state.pieces[action.id],dx=action.x-p.x,dy=action.y-p.y;if(Math.abs(dx)+Math.abs(dy)<EPS)return fail('仍在原处。');if(!clearTranslation(state,ids,dx,dy))return fail('搬运路径被纸边、隔板或其他窗片挡住；不能越过它们。');ids.forEach(id=>{next.pieces[id].x+=dx;next.pieces[id].y+=dy;});}
  else{if(action.type==='rotate'&&(!Number.isInteger(action.quarter??1)||norm(action.quarter??1)===0))return fail('每次转九十度。');if(!turningClearance(state,ids,pivot))return fail('转动夹具的整圈空间不足；先搬到开阔处。');if(action.type==='rotate'){const q=action.quarter??1;ids.forEach(id=>{const p=next.pieces[id],v=turn([p.x-pivot[0],p.y-pivot[1]],q);p.x=pivot[0]+v[0];p.y=pivot[1]+v[1];p.q=norm(p.q+q);});}else ids.forEach(id=>{const p=next.pieces[id];p.x=2*pivot[0]-p.x;p.q=norm(-p.q);p.flip=!p.flip;});}
  if(!validGeometry(next))return fail('窗片重叠或越界。');merge(next);return {state:next,message:next.groups.length<state.groups.length?'星图正确接边：自动成为不可拆的刚性组合。':ids.length>1?'整组一起移动；只有撤销能拆回合组前。':'已搬动星图片。'};
}
export function complete(state){return validGeometry(state)&&PIECES.every(p=>contained(polygon(state,p.id),FRAME))&&JOINS.every(j=>correctJoin(state,j));}
function snap(state,id,x,y){const p=PIECES.find(p=>p.id===id),pose=state.pieces[id],candidates=[];if(pose.q===0&&!pose.flip)candidates.push([FRAME.x+p.center[0]*SCALE,FRAME.y+p.center[1]*SCALE]);for(const join of JOINS.filter(j=>j.a===id||j.b===id)){const other=join.a===id?join.b:join.a,op=state.pieces[other];if(groupMembers(state,id).includes(other)||pose.q!==op.q||pose.flip!==op.flip)continue;const oc=PIECES.find(p=>p.id===other).center;let v=[(p.center[0]-oc[0])*SCALE,(p.center[1]-oc[1])*SCALE];if(pose.flip)v[0]=-v[0];v=turn(v,pose.q);candidates.push([op.x+v[0],op.y+v[1]]);}return candidates.filter(p=>Math.hypot(p[0]-x,p[1]-y)<10).sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y)).find(p=>reduce(state,{type:'move',id,x:p[0],y:p[1]}).state!==state)||[x,y];}
function path(ctx,p){ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();}
function text(ctx,s,x,y,size=12,color='#634b38'){ctx.font=`${size}px Journal, serif`;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';const m=ctx.measureText(s);ctx.fillText(s,x,y+((m.actualBoundingBoxAscent||size*.75)-(m.actualBoundingBoxDescent||size*.15))/2);}
function art(ctx,project){ctx.strokeStyle='#7a5939';ctx.lineWidth=1.35;ctx.beginPath();for(let i=0;i<=8;i++){const a=i*Math.PI/4,r=i%2?.43:.9,p=project([2+Math.cos(a)*r,2+Math.sin(a)*r]);i?ctx.lineTo(...p):ctx.moveTo(...p);}ctx.closePath();ctx.stroke();for(const [a,b]of [[[0,1],[4,3]],[[1,4],[3,0]]]){ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));ctx.stroke();}}
function draw(ctx,state,{selected}={}){ctx.save();ctx.fillStyle='#eadbbb';ctx.strokeStyle='#ac9270';ctx.beginPath();ctx.roundRect(20,8,320,112,12);ctx.fill();ctx.stroke();text(ctx,'选印章 → 来源格 → 目标格',117,25,12);const hits=[];state.patch.forEach((c,i)=>{const x=47+i*52;ctx.fillStyle=c==='red'?'#b96e5c':'#788e9a';ctx.beginPath();ctx.arc(x,56,17,0,7);ctx.fill();ctx.strokeStyle=state.source===i?'#68462b':'#f7edcf';ctx.lineWidth=state.source===i?4:1;ctx.stroke();text(ctx,['甲','乙','丙'][i],x,56,12,'#fff7df');hits.push({id:`cell${i}`,x:x-22,y:34,w:44,h:44});});text(ctx,'目标：蓝 · 红 · 红',100,88,12);text(ctx,state.stamp?`${state.stamp==='swap'?'交换':'复制'}：${state.source===null?'点来源格':'点目标格'}`:'交换 / 复制各一次，可自选格',112,107,10);
const ref=v=>[257+v[0]*16,31+v[1]*16];PIECES.forEach((p,i)=>{path(ctx,p.vertices.map(ref));ctx.fillStyle=COLORS[i];ctx.fill();ctx.strokeStyle='#967b55';ctx.lineWidth=.7;ctx.stroke();});art(ctx,ref);text(ctx,'完整星图',289,108,10);
ctx.fillStyle='rgba(244,231,199,.8)';ctx.strokeStyle='#a48b65';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(WORKSPACE.x,WORKSPACE.y,WORKSPACE.w,WORKSPACE.h,9);ctx.fill();ctx.stroke();text(ctx,'天文台 · 接齐星图并填满框',180,158,12);ctx.fillStyle='#f6ecd2';ctx.fillRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);ctx.strokeStyle='#856342';ctx.lineWidth=5;ctx.strokeRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);ctx.save();ctx.globalAlpha=.18;art(ctx,v=>[FRAME.x+v[0]*SCALE,FRAME.y+v[1]*SCALE]);PIECES.forEach(p=>{path(ctx,p.vertices.map(v=>[FRAME.x+v[0]*SCALE,FRAME.y+v[1]*SCALE]));ctx.stroke();});ctx.restore();text(ctx,'转动须整圈留空；长拖动也不能穿墙',180,340,11);
OBSTACLES.forEach(o=>{ctx.fillStyle='#9b7951';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.strokeStyle='#d5ba87';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(o.x+5,o.y+10);ctx.lineTo(o.x+o.w-5,o.y+10);ctx.stroke();ctx.setLineDash([]);});text(ctx,'60',180,385,10);text(ctx,'实物窄口 · 大片先侧转再通过',180,411,11);text(ctx,'材料桌 · 提前拼大，可能搬不过窄口',180,818,11);
const members=groupMembers(state,selected);if(members.length){const pivot=members.reduce((a,id)=>[a[0]+state.pieces[id].x/members.length,a[1]+state.pieces[id].y/members.length],[0,0]),r=Math.max(...members.flatMap(id=>polygon(state,id).map(p=>Math.hypot(p[0]-pivot[0],p[1]-pivot[1]))));ctx.strokeStyle='rgba(112,79,47,.4)';ctx.setLineDash([3,4]);ctx.beginPath();ctx.arc(...pivot,r,0,7);ctx.stroke();ctx.setLineDash([]);}
for(const [i,p]of PIECES.entries()){const poly=polygon(state,p.id),pose=state.pieces[p.id],pr=v=>project(p,pose,v);ctx.save();path(ctx,poly);ctx.shadowColor='#755a3e55';ctx.shadowBlur=3;ctx.shadowOffsetY=2;ctx.fillStyle=COLORS[i];ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.strokeStyle=members.includes(p.id)?'#704421':'#8b7052';ctx.lineWidth=members.includes(p.id)?3:1.2;ctx.stroke();ctx.clip();art(ctx,pr);ctx.restore();for(const j of JOINS.filter(j=>j.a===p.id||j.b===p.id)){const m=[(j.edge[0][0]+j.edge[1][0])/2,(j.edge[0][1]+j.edge[1][1])/2],mark=pr(m.map((n,k)=>n*.85+p.center[k]*.15));ctx.beginPath();ctx.arc(...mark,3.3,0,7);ctx.fillStyle=edgeColor(state,j,p.id)==='red'?'#a34e41':'#587383';ctx.fill();ctx.strokeStyle='#f8eed3';ctx.lineWidth=1;ctx.stroke();if(p.id==='p3')text(ctx,['甲','乙','丙'][PATCH_JOINS.indexOf(j)],mark[0],mark[1]-9,8);}
const xs=poly.map(v=>v[0]),ys=poly.map(v=>v[1]);hits.push({id:p.id,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),contains:(x,y)=>pointInPolygon([x,y],poly)});}
text(ctx,selected?`${PIECES.find(p=>p.id===selected)?.name||''} · ${members.length}片刚性组合`:'先选再点空处，或拖动；分段搬运绕开障碍',180,855,12);ctx.restore();return hits;}
// Legal counterexample: assembling these two on the material table creates
// a 104px-wide rigid triangle, wider than the physical 60px transfer slit.
export const earlyAssembly=[
  {type:'move',id:'p1',x:145.33333333333334,y:552},
  {type:'move',id:'p0',x:90,y:455},
  {type:'rotate',id:'p0',quarter:-1},
  {type:'move',id:'p0',x:180,y:455},
  {type:'move',id:'p0',x:180,y:517.3333333333334},
];
export const solution=[
  {
    "type": "pattern",
    "tool": "swap",
    "from": 0,
    "to": 1
  },
  {
    "type": "pattern",
    "tool": "copy",
    "from": 1,
    "to": 2
  },
  {
    "type": "move",
    "id": "p1",
    "x": 175,
    "y": 351
  },
  {
    "type": "move",
    "id": "p1",
    "x": 145.33333333333334,
    "y": 237
  },
  {
    "type": "move",
    "id": "p0",
    "x": 135,
    "y": 446
  },
  {
    "type": "move",
    "id": "p0",
    "x": 187,
    "y": 394
  },
  {
    "type": "move",
    "id": "p0",
    "x": 187,
    "y": 316
  },
  {
    "type": "rotate",
    "id": "p0",
    "quarter": -1
  },
  {
    "type": "move",
    "id": "p0",
    "x": 239,
    "y": 251
  },
  {
    "type": "move",
    "id": "p0",
    "x": 180,
    "y": 202.33333333333334
  },
  {
    "type": "move",
    "id": "p6",
    "x": 149,
    "y": 695
  },
  {
    "type": "flip",
    "id": "p6"
  },
  {
    "type": "move",
    "id": "p6",
    "x": 134,
    "y": 669
  },
  {
    "type": "move",
    "id": "p6",
    "x": 134,
    "y": 604
  },
  {
    "type": "move",
    "id": "p6",
    "x": 219,
    "y": 224
  },
  {
    "type": "move",
    "id": "p3",
    "x": 135,
    "y": 570
  },
  {
    "type": "move",
    "id": "p3",
    "x": 197.33333333333331,
    "y": 237
  },
  {
    "type": "move",
    "id": "p4",
    "x": 180,
    "y": 263
  },
  {
    "type": "move",
    "id": "p2",
    "x": 194,
    "y": 431
  },
  {
    "type": "move",
    "id": "p2",
    "x": 181,
    "y": 418
  },
  {
    "type": "move",
    "id": "p2",
    "x": 181,
    "y": 392
  },
  {
    "type": "move",
    "id": "p2",
    "x": 214.66666666666666,
    "y": 271.66666666666663
  },
  {
    "type": "move",
    "id": "p5",
    "x": 233,
    "y": 563
  },
  {
    "type": "move",
    "id": "p5",
    "x": 154,
    "y": 280.3333333333333
  }
];
export const game={id:'workshop',title:'星图工坊',kicker:'自选印纹 × 刚性接边 × 窄口搬运',goal:'把七片星图从材料桌搬过实物窄口，在天文台拼好。',height:875,create,reduce,complete,solution,draw,
instructions:['交换和复制各一次；点印章后，自选来源格和目标格。','正确图案与接边珠吻合就自动合组，组合不能拆，撤销可恢复。','隔板窄口宽60；大片宽52才能通过。旋转或翻面需要虚线圆内留空。'],
controls(state,selected){return [{id:'swap',label:`交换印章 · ${state.tools.swap}次`,action:{type:'stamp',tool:state.stamp==='swap'?null:'swap'},disabled:!state.tools.swap},{id:'copy',label:`复制印章 · ${state.tools.copy}次`,action:{type:'stamp',tool:state.stamp==='copy'?null:'copy'},disabled:!state.tools.copy},{id:'rotate',label:'↻ 整组转90°',action:{type:'rotate',id:selected},disabled:!state.pieces[selected],quick:true},{id:'flip',label:'↔ 整组翻面',action:{type:'flip',id:selected},disabled:!state.pieces[selected],quick:true}];},
pointer(state,{selected,hit,from,to,drag}){if(hit?.startsWith('cell'))return {selected,action:{type:'cell',index:Number(hit.slice(4))}};if(!drag&&hit)return {selected:hit};const id=drag?(hit||selected):selected;if(!state.pieces[id])return {selected};const p=state.pieces[id],raw=drag?[p.x+to.x-from.x,p.y+to.y-from.y]:[to.x,to.y],v=snap(state,id,...raw);return {selected:id,action:{type:'move',id,x:v[0],y:v[1]}};},
status(state){return complete(state)?'天文台的星图亮起来了。':`${state.groups.length}组 · ${JOINS.filter(j=>correctJoin(state,j)).length}/${JOINS.length}条接边吻合`;},hint(state){return state.patch.some((v,i)=>v!==TARGET_PATCH[i])?'复制会覆盖目标格；想好来源格在复制时应该是什么颜色。':'观察窄口：拼得更大不一定更容易搬。大片需要侧转，分段绕过其他片。';},finish:'星图已送到天文台。你决定了在哪儿连接、怎样搬运。',describe(state){return {frame:FRAME,workspace:WORKSPACE,aperture:APERTURE,obstacles:OBSTACLES,patch:state.patch,tools:state.tools,groups:state.groups,polygons:Object.fromEntries(PIECES.map(p=>[p.id,polygon(state,p.id)]))};}};
