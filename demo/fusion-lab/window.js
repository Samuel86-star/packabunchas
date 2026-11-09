// Exact, convex seven-piece tangram geometry. Coordinates are independent of DOM.
export const SCALE = 36;
export const FRAME = { x: 108, y: 175, w: 144, h: 144 };
export const WORKSPACE = { x: 10, y: 132, w: 340, h: 492 };
const EPS = 1e-6;
const COLORS = ['#c8b17b', '#d6a089', '#b3b58d', '#bb9290', '#b4aaa9', '#d9c294', '#a9b5b0'];
const RAW = [
  [[0,0],[4,0],[2,2]], [[0,0],[2,2],[0,4]],
  [[4,2],[4,4],[2,4]], [[2,2],[3,1],[3,3]],
  [[1,3],[2,2],[3,3],[2,4]], [[0,4],[1,3],[2,4]],
  [[3,1],[4,0],[4,2],[3,3]],
];
const NAMES = ['晨光大片', '暮光大片', '中三角', '印纹片', '方窗片', '小三角', '斜窗片'];
export const PIECES = RAW.map((vertices, i) => ({
  id: `p${i}`, name: NAMES[i], vertices,
  center: vertices.reduce((c,p) => [c[0]+p[0]/vertices.length,c[1]+p[1]/vertices.length], [0,0]),
}));
const norm = a => ((a % 4) + 4) % 4;
const rotate = (p,q) => { for(let n=norm(q);n--; ) p=[-p[1],p[0]]; return p; };
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
function worldPoint(piece, pose, p) {
  let v=[(p[0]-piece.center[0])*SCALE,(p[1]-piece.center[1])*SCALE];
  if(pose.flip) v[0]=-v[0]; v=rotate(v,pose.q);
  return [pose.x+v[0],pose.y+v[1]];
}
export function polygon(state,id) {
  const piece=PIECES.find(p=>p.id===id), pose=state.pieces[id];
  return piece.vertices.map(p=>worldPoint(piece,pose,p));
}
export function polygonArea(poly) {
  return Math.abs(poly.reduce((a,p,i)=>a+cross(p,poly[(i+1)%poly.length]),0))/2;
}
export function pointInPolygon(point,poly) {
  let sign=0;
  for(let i=0;i<poly.length;i++) {
    const c=cross(sub(poly[(i+1)%poly.length],poly[i]),sub(point,poly[i]));
    if(Math.abs(c)<EPS) continue;
    if(sign && sign!==Math.sign(c)) return false; sign=Math.sign(c);
  }
  return true;
}
export function polygonsOverlap(a,b) {
  // SAT: touching edges/vertices are legal, positive-area intersections are not.
  for(const poly of [a,b]) for(let i=0;i<poly.length;i++) {
    const edge=sub(poly[(i+1)%poly.length],poly[i]), axis=[-edge[1],edge[0]];
    const aa=a.map(p=>p[0]*axis[0]+p[1]*axis[1]);
    const bb=b.map(p=>p[0]*axis[0]+p[1]*axis[1]);
    if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=EPS) return false;
  }
  return true;
}
export function contained(poly,rect=FRAME) {
  return poly.every(([x,y])=>x>=rect.x-EPS && x<=rect.x+rect.w+EPS && y>=rect.y-EPS && y<=rect.y+rect.h+EPS);
}
function commonEdge(a,b) {
  for(let i=0;i<a.length;i++) for(let j=0;j<b.length;j++) {
    const p=a[i],v=sub(a[(i+1)%a.length],p), r=b[j],s=b[(j+1)%b.length];
    if(Math.abs(cross(v,sub(r,p)))>EPS || Math.abs(cross(v,sub(s,p)))>EPS) continue;
    const k=Math.abs(v[0])>Math.abs(v[1])?0:1;
    const t=[(r[k]-p[k])/v[k],(s[k]-p[k])/v[k]].sort((x,y)=>x-y);
    const lo=Math.max(0,t[0]),hi=Math.min(1,t[1]);
    if(hi-lo>EPS) return [[p[0]+v[0]*lo,p[1]+v[1]*lo],[p[0]+v[0]*hi,p[1]+v[1]*hi]];
  }
  return null;
}
export const JOINS=[];
for(let a=0;a<PIECES.length;a++) for(let b=a+1;b<PIECES.length;b++) {
  const edge=commonEdge(RAW[a],RAW[b]);
  if(edge) JOINS.push({a:`p${a}`,b:`p${b}`,edge});
}
const PATCH_JOINS=JOINS.filter(j=>j.a==='p3'||j.b==='p3');
const TARGET_PATCH=['blue','red','red'];
export function edgeColor(state,join,id) {
  const patchIndex=PATCH_JOINS.indexOf(join);
  if(patchIndex>=0) return id==='p3'?state.patch[patchIndex]:TARGET_PATCH[patchIndex];
  return JOINS.indexOf(join)%2?'red':'blue';
}
export function correctJoin(state,join) {
  const a=state.pieces[join.a],b=state.pieces[join.b];
  if(norm(a.q)!==norm(b.q)||a.flip!==b.flip||edgeColor(state,join,join.a)!==edgeColor(state,join,join.b)) return false;
  const pa=PIECES.find(p=>p.id===join.a),pb=PIECES.find(p=>p.id===join.b);
  return join.edge.every(p=>dist(worldPoint(pa,a,p),worldPoint(pb,b,p))<EPS);
}
export function groupMembers(state,id) { return state.groups.find(g=>g.includes(id))||[]; }
function mergeGroups(state) {
  for(const join of JOINS) if(correctJoin(state,join)) {
    const ai=state.groups.findIndex(g=>g.includes(join.a)),bi=state.groups.findIndex(g=>g.includes(join.b));
    if(ai!==bi) { state.groups[ai].push(...state.groups[bi]); state.groups.splice(bi,1); }
  }
}
export function create() {
  const poses=[[65,415,1,false],[210,410,0,false],[285,540,1,false],[175,550,2,false],[72,550,1,false],[310,270,1,false],[45,220,0,true]];
  return { pieces:Object.fromEntries(PIECES.map((p,i)=>[p.id,{x:poses[i][0],y:poses[i][1],q:poses[i][2],flip:poses[i][3]}])),
    groups:PIECES.map(p=>[p.id]),patch:['red','blue','blue'],tools:{swap:1,copy:1} };
}
function validGeometry(state) {
  const polys=PIECES.map(p=>polygon(state,p.id));
  return polys.every(p=>contained(p,WORKSPACE)) && polys.every((p,i)=>polys.slice(i+1).every(q=>!polygonsOverlap(p,q)));
}
export function reduce(state,action) {
  if(!action||typeof action!=='object') return {state,message:'请选择一块窗片。'};
  if(action.type==='swap'||action.type==='copy') {
    if(!state.tools[action.type]) return {state,message:'这枚工具已用完；可撤销找回。'};
    const next=structuredClone(state); next.tools[action.type]--;
    if(action.type==='swap') [next.patch[0],next.patch[1]]=[next.patch[1],next.patch[0]];
    else next.patch[2]=next.patch[1];
    mergeGroups(next);
    return {state:next,message:action.type==='swap'?'已交换①②；观察印纹片的接边珠。':'已将②复制到③；工具各只有一次。'};
  }
  if(!['move','rotate','flip'].includes(action.type)||!Object.hasOwn(state.pieces,action.id)) return {state,message:'请选择窗片后操作。'};
  const ids=groupMembers(state,action.id), next=structuredClone(state);
  const pivot=ids.reduce((c,id)=>[c[0]+state.pieces[id].x/ids.length,c[1]+state.pieces[id].y/ids.length],[0,0]);
  if(action.type==='move') {
    if(!Number.isFinite(action.x)||!Number.isFinite(action.y)) return {state,message:'落点无效。'};
    const origin=state.pieces[action.id],dx=action.x-origin.x,dy=action.y-origin.y;
    if(Math.abs(dx)+Math.abs(dy)<EPS) return {state,message:'窗片留在原处。'};
    ids.forEach(id=>{next.pieces[id].x+=dx;next.pieces[id].y+=dy;});
  } else if(action.type==='rotate') {
    const q=action.quarter??1;
    if(!Number.isInteger(q)||norm(q)===0) return {state,message:'每次旋转九十度。'};
    ids.forEach(id=>{const p=next.pieces[id],v=rotate([p.x-pivot[0],p.y-pivot[1]],q);p.x=pivot[0]+v[0];p.y=pivot[1]+v[1];p.q=norm(p.q+q);});
  } else ids.forEach(id=>{const p=next.pieces[id];p.x=2*pivot[0]-p.x;p.q=norm(-p.q);p.flip=!p.flip;});
  if(!validGeometry(next)) return {state,message:'窗片相交或越过工作纸边缘，请先移到空处。'};
  mergeGroups(next);
  return {state:next,message:next.groups.length<state.groups.length?'接边吻合，窗片已成为刚性组合。':ids.length>1?'整组合一起移动；撤销可以拆回上一步。':'已调整窗片。'};
}
export function complete(state) {
  return validGeometry(state) && PIECES.every(p=>contained(polygon(state,p.id))) && JOINS.every(j=>correctJoin(state,j));
}
export const solution=[
  {type:'swap'},{type:'copy'},
  {type:'move',id:'p0',x:180,y:230},{type:'rotate',id:'p0',quarter:-1},{type:'move',id:'p0',x:180,y:199},
  {type:'move',id:'p1',x:132,y:247},
  {type:'rotate',id:'p2',quarter:-1},{type:'move',id:'p2',x:228,y:295},
  {type:'rotate',id:'p3',quarter:2},{type:'move',id:'p3',x:204,y:247},
  {type:'rotate',id:'p4',quarter:-1},{type:'move',id:'p4',x:180,y:283},
  {type:'rotate',id:'p5',quarter:-1},{type:'move',id:'p5',x:144,y:307},
  {type:'flip',id:'p6'},{type:'move',id:'p6',x:234,y:229},
];
function snapMove(state,id,x,y) {
  const pose=state.pieces[id],piece=PIECES.find(p=>p.id===id),candidates=[];
  // Magnetic translation at nearby true picture joins; never changes orientation.
  for(const join of JOINS) if(join.a===id||join.b===id) {
    const other=join.a===id?join.b:join.a, op=state.pieces[other];
    if(groupMembers(state,id).includes(other)||pose.q!==op.q||pose.flip!==op.flip) continue;
    const oc=PIECES.find(p=>p.id===other).center;
    let v=[(piece.center[0]-oc[0])*SCALE,(piece.center[1]-oc[1])*SCALE];if(pose.flip)v[0]=-v[0];v=rotate(v,pose.q);
    candidates.push([op.x+v[0],op.y+v[1]]);
  }
  // Gentle alignment to the visible reference frame, without locking placement.
  let v=[piece.center[0]*SCALE,piece.center[1]*SCALE];
  if(pose.q===0&&!pose.flip)candidates.push([FRAME.x+v[0],FRAME.y+v[1]]);
  const near=candidates.filter(p=>dist(p,[x,y])<12).sort((a,b)=>dist(a,[x,y])-dist(b,[x,y]));
  for(const p of near) if(reduce(state,{type:'move',id,x:p[0],y:p[1]}).state!==state) return p;
  return [x,y];
}
function path(ctx,poly) {ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();}
function text(ctx,s,x,y,size=12,color='#634b38') {
  ctx.font=`${size}px Journal, serif`;ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const m=ctx.measureText(s);ctx.fillText(s,x,y+((m.actualBoundingBoxAscent||size*.75)-(m.actualBoundingBoxDescent||size*.15))/2);
}
function drawArt(ctx,project) {
  ctx.strokeStyle='#8b6841';ctx.lineWidth=1.6;
  ctx.beginPath();for(let i=0;i<=8;i++){const a=i*Math.PI/4,r=i%2?.43:.9,p=project([2+Math.cos(a)*r,2+Math.sin(a)*r]);i?ctx.lineTo(...p):ctx.moveTo(...p);}ctx.closePath();ctx.stroke();
  for(const [a,b] of [[[0,1],[4,3]],[[1,4],[3,0]]]){ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));ctx.stroke();}
}
function draw(ctx,state,{selected}={}) {
  ctx.save();ctx.fillStyle='#eadbbb';ctx.strokeStyle='#a08b68';ctx.lineWidth=1;
  ctx.beginPath();ctx.roundRect(20,8,320,111,12);ctx.fill();ctx.stroke();
  text(ctx,'修印纹 · 工具各一次',117,25,14);
  state.patch.forEach((c,i)=>{ctx.fillStyle=c==='red'?'#b96e5c':'#788e9a';ctx.beginPath();ctx.arc(63+i*47,52,13,0,Math.PI*2);ctx.fill();text(ctx,String(i+1),63+i*47,52,12,'#fff6df');});
  text(ctx,'目标：蓝 · 红 · 红',114,79,12);text(ctx,'三格颜色对应印纹片的接边珠',119,101,11);
  const ref=p=>[254+p[0]*16,27+p[1]*16];
  PIECES.forEach((p,i)=>{path(ctx,p.vertices.map(ref));ctx.fillStyle=COLORS[i];ctx.fill();ctx.strokeStyle='#9a815d';ctx.lineWidth=.6;ctx.stroke();});drawArt(ctx,ref);text(ctx,'完整星图参考',286,104,10);
  ctx.fillStyle='rgba(245,234,210,.62)';ctx.strokeStyle='#ad9063';ctx.setLineDash([4,3]);ctx.lineWidth=1.5;
  ctx.beginPath();ctx.roundRect(WORKSPACE.x,WORKSPACE.y,WORKSPACE.w,WORKSPACE.h,10);ctx.fill();ctx.stroke();ctx.setLineDash([]);
  text(ctx,'窗框：轮廓填满 + 星图接边',180,148,12);
  ctx.fillStyle='#f3e9cc';ctx.fillRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);ctx.strokeStyle='#896645';ctx.lineWidth=5;ctx.strokeRect(FRAME.x,FRAME.y,FRAME.w,FRAME.h);
  ctx.save();ctx.globalAlpha=.19;PIECES.forEach(p=>{path(ctx,p.vertices.map(([x,y])=>[FRAME.x+x*SCALE,FRAME.y+y*SCALE]));ctx.strokeStyle='#816344';ctx.lineWidth=.9;ctx.stroke();});drawArt(ctx,p=>[FRAME.x+p[0]*SCALE,FRAME.y+p[1]*SCALE]);ctx.restore();
  const members=groupMembers(state,selected),hits=[];
  for(const [i,piece] of PIECES.entries()) {
    const pose=state.pieces[piece.id],poly=polygon(state,piece.id),project=p=>worldPoint(piece,pose,p);
    ctx.save();path(ctx,poly);ctx.shadowColor='rgba(68,42,23,.2)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;ctx.fillStyle=COLORS[i];ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.strokeStyle=members.includes(piece.id)?'#80552f':'#806448';ctx.lineWidth=members.includes(piece.id)?3:1.4;ctx.stroke();ctx.clip();drawArt(ctx,project);ctx.restore();
    for(const join of JOINS.filter(j=>j.a===piece.id||j.b===piece.id)) {
      const m=[(join.edge[0][0]+join.edge[1][0])/2,(join.edge[0][1]+join.edge[1][1])/2];
      // Inset each bead so both sides of the seam remain visible.
      const mark=project([m[0]*.88+piece.center[0]*.12,m[1]*.88+piece.center[1]*.12]);
      ctx.beginPath();ctx.arc(...mark,3.4,0,Math.PI*2);ctx.fillStyle=edgeColor(state,join,piece.id)==='red'?'#a74f41':'#5d7887';ctx.fill();ctx.strokeStyle='#f6e8c8';ctx.lineWidth=1;ctx.stroke();
      const index=PATCH_JOINS.indexOf(join);if(piece.id==='p3')text(ctx,String(index+1),mark[0],mark[1]-10,9);
    }
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);hits.push({id:piece.id,x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),contains:(x,y)=>pointInPolygon([x,y],poly)});
  }
  text(ctx,selected?`${PIECES.find(p=>p.id===selected)?.name||''} · ${members.length}片组合`:'拖动窗片；也可先选，再点空白落下',180,643,12);
  ctx.restore();return hits;
}
export const game={id:'window',title:'拼回一扇星图窗',kicker:'印纹顺序 × 正确接边 × 七巧真几何',goal:'七片不重叠填满窗框，同时接齐星图。',height:670,
  instructions:['拖动或先选窗片、再点空白位置；同色接边珠吻合时自动合组。','旋转与翻面作用于整个组合；移错可撤销，组合不锁在窗框。','红蓝印纹工具各一次，顺序会改变结果；撤销也恢复工具。'],
  create,reduce,complete,solution,draw,
  controls(state,selected){return [
    {id:'swap',label:`交换①② · ${state.tools.swap}次`,action:{type:'swap'},disabled:!state.tools.swap},
    {id:'copy',label:`复制②→③ · ${state.tools.copy}次`,action:{type:'copy'},disabled:!state.tools.copy},
    {id:'rotate',label:'↻ 组合转90°',action:{type:'rotate',id:selected},disabled:!selected},
    {id:'flip',label:'↔ 整组翻面',action:{type:'flip',id:selected},disabled:!selected},
  ];},
  pointer(state,{selected,hit,from,to,drag}) {
    if(!drag&&hit) return {selected:hit};
    const id=drag?(hit||selected):selected;
    if(!id||!state.pieces[id])return {selected};
    const pose=state.pieces[id],raw=drag?[pose.x+to.x-from.x,pose.y+to.y-from.y]:[to.x,to.y];
    const [x,y]=snapMove(state,id,...raw);return {selected:id,action:{type:'move',id,x,y}};
  },
  status(state){return complete(state)?'星图与窗框都完整了。':`${state.groups.length}组窗片 · ${JOINS.filter(j=>correctJoin(state,j)).length}/${JOINS.length}条星图接边吻合`;},
  hint(state){return state.patch.every((c,i)=>c===TARGET_PATCH[i])?'参照右上完整星图，接边珠同色还需要方向、位置一起吻合。':'复制会覆盖③，而且只有一次。先想想②在复制时应该是什么颜色。';},
  describe(state){return {frame:FRAME,workspace:WORKSPACE,patch:state.patch,tools:state.tools,groups:state.groups,polygons:Object.fromEntries(PIECES.map(p=>[p.id,polygon(state,p.id)]))};},
};
