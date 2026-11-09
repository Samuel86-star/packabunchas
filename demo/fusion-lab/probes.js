// Piece Out establishes non-touching linked parts. These two chambers, shared
// translation, independent rail gates and the authored puzzle are original here.
export const BOARDS={upper:{x:45,y:92,u:54,cols:5,rows:3,name:'上舱'},lower:{x:45,y:326,u:54,cols:5,rows:4,name:'下舱'}};
export const GOALS={upper:[4,1],lower:[4,2]};
export const WALLS={upper:[[2,0]],lower:[]};
export const GATES=[
 {id:'upper-gate',board:'upper',name:'上舱竖挡板',axis:'vertical',mark:'↕',cells:[[0,0],[0,1]],x:1,y:1},
 {id:'lower-gate',board:'lower',name:'下舱横挡板',axis:'horizontal',mark:'↔',cells:[[0,0],[1,0]],x:1,y:3}
];
const gateDefinition=id=>GATES.find(g=>g.id===id);
export function create(){return {probes:[{board:'upper',x:1,y:0},{board:'lower',x:1,y:1}],gates:GATES.map(({id,x,y})=>({id,x,y})),last:null};}
export function gateCells(g){return gateDefinition(g.id).cells.map(([x,y])=>[x+g.x,y+g.y]);}
const inside=(board,x,y)=>x>=0&&y>=0&&x<BOARDS[board].cols&&y<BOARDS[board].rows;
const same=(p,x,y)=>p[0]===x&&p[1]===y;
function probeBlock(s,p){
 const name=BOARDS[p.board].name;
 if(!inside(p.board,p.x,p.y))return `${name}探针将越界`;
 if(WALLS[p.board].some(c=>same(c,p.x,p.y)))return `${name}固定隔墙挡住探针`;
 const gate=s.gates.find(g=>gateDefinition(g.id).board===p.board&&gateCells(g).some(c=>same(c,p.x,p.y)));
 return gate?`${gateDefinition(gate.id).name}挡住探针`:'';
}
function gateBlock(s,g){
 const def=gateDefinition(g.id),points=gateCells(g);
 if(points.some(([x,y])=>!inside(def.board,x,y)))return `${def.name}将越界`;
 if(points.some(([x,y])=>WALLS[def.board].some(c=>same(c,x,y))))return `${def.name}遇到固定隔墙`;
 if(points.some(([x,y])=>s.probes.some(p=>p.board===def.board&&p.x===x&&p.y===y)))return `${def.name}的路径被${BOARDS[def.board].name}探针挡住`;
 if(points.some(([x,y])=>s.gates.some(other=>other.id!==g.id&&gateDefinition(other.id).board===def.board&&gateCells(other).some(c=>same(c,x,y)))))return `${def.name}的路径被另一挡板占用`;
 return '';
}
export function reduce(s,a){
 const fail=message=>({state:s,message});
 if(a?.type!=='slide')return fail('只有绑定探针的同步平移与挡板的轴向滑动；不能拆绑定、旋转或锁停。');
 if(!Number.isInteger(a.dx)||!Number.isInteger(a.dy)||(!a.dx&&!a.dy)||(a.dx&&a.dy))return fail('一次只沿一个方向移动整格，不能斜移或原地移动。');
 const n=Math.abs(a.dx||a.dy),dx=Math.sign(a.dx),dy=Math.sign(a.dy);
 if(n>5)return fail('路径超出船舱，整步拒绝。');
 if(a.id==='probes'){
  for(let step=1;step<=n;step++)for(const p of s.probes){
   const reason=probeBlock(s,{...p,x:p.x+dx*step,y:p.y+dy*step});
   if(reason)return fail(`${reason}（第${step}格）；两枚都停在原位，整步拒绝。`);
  }
  const probes=s.probes.map(p=>({...p,x:p.x+a.dx,y:p.y+a.dy}));
  return {state:{...s,probes,last:{id:'probes',before:s.probes.map(p=>({...p})),after:probes.map(p=>({...p}))}},message:'两枚探针执行同一指令；每一格路径都已检查。'};
 }
 const g=s.gates.find(g=>g.id===a.id),def=gateDefinition(a.id);
 if(!g||!def)return fail('点选一枚探针或有箭头的挡板。');
 if((def.axis==='vertical'&&a.dx)||(def.axis==='horizontal'&&a.dy))return fail(`${def.name}只允许${def.axis==='vertical'?'上下':'左右'}滑动，不能抬起。`);
 for(let step=1;step<=n;step++){
  const reason=gateBlock(s,{...g,x:g.x+dx*step,y:g.y+dy*step});
  if(reason)return fail(`${reason}（第${step}格）；挡板整步停在原位。`);
 }
 const next={...g,x:g.x+a.dx,y:g.y+a.dy};
 return {state:{...s,gates:s.gates.map(p=>p.id===g.id?next:p),last:{id:g.id,board:def.board,before:gateCells(g),after:gateCells(next)}},message:`${def.name}沿轨道让出空间；探针不会随挡板移动。`};
}
export function complete(s){return s.probes.length===2&&['upper','lower'].every(board=>s.probes.some(p=>p.board===board&&same(GOALS[board],p.x,p.y)));}
const directions=[['left','← 左移一格',-1,0],['right','右移一格 →',1,0],['up','↑ 上移一格',0,-1],['down','下移一格 ↓',0,1]];
export function previews(s,id){
 const def=gateDefinition(id);
 if(id!=='probes'&&!def)return [];
 return directions.filter(([, ,dx,dy])=>!def||(def.axis==='horizontal'?!dy:!dx)).map(([key,label,dx,dy])=>{
  const action={type:'slide',id,dx,dy},out=reduce(s,action);
  return {key,label,action,legal:out.state!==s,reason:out.message,points:id==='probes'?s.probes.map(p=>({board:p.board,cells:[[p.x+dx,p.y+dy]]})): [{board:def.board,cells:gateCells({...s.gates.find(g=>g.id===id),x:s.gates.find(g=>g.id===id).x+dx,y:s.gates.find(g=>g.id===id).y+dy})}]};
 });
}
export function controls(s,id){return previews(s,id).map(p=>({id:p.key,label:p.label,action:p.action,disabled:!p.legal,quick:false}));}
export function pointer(s,e){
 const known=e.hit==='probes'||s.gates.some(g=>g.id===e.hit);
 if(!e.drag)return {selected:known?e.hit:null};
 if(!known)return {selected:null};
 return {selected:e.hit,action:{type:'slide',id:e.hit,dx:Math.round((e.to.x-e.from.x)/54),dy:Math.round((e.to.y-e.from.y)/54)}};
}
function text(c,t,x,y,size=13,color='#604730'){
 c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='alphabetic';const m=c.measureText(t);c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
}
function rect(c,x,y,w,h,fill,stroke='#967451',radius=9){c.fillStyle=fill;c.strokeStyle=stroke;c.beginPath();c.roundRect(x,y,w,h,radius);c.fill();c.stroke();}
function centre(board,x,y){const b=BOARDS[board];return {x:b.x+(x+.5)*b.u,y:b.y+(y+.5)*b.u};}
export function draw(c,s,{selected}={}){
 const hits=[],options=previews(s,selected),def=gateDefinition(selected);
 text(c,'双探针联动 · 两处一起抵达',180,23,17);
 text(c,'同向同距 · 任一边受阻，两枚都不动',180,50,13);
 for(const [board,b]of Object.entries(BOARDS)){
  text(c,`${b.name} · ${board==='upper'?'竖挡板只许 ↕':'横挡板只许 ↔'}`,180,b.y-17,13);
  c.lineWidth=1.5;rect(c,b.x-9,b.y-8,b.cols*b.u+18,b.rows*b.u+16,'#dfc59d');
  for(let y=0;y<b.rows;y++)for(let x=0;x<b.cols;x++){
   c.lineWidth=.6;c.fillStyle=(x+y)%2?'#edddbd':'#e9d6b1';c.fillRect(b.x+x*b.u,b.y+y*b.u,b.u,b.u);c.strokeStyle='#b29a75';c.strokeRect(b.x+x*b.u,b.y+y*b.u,b.u,b.u);
  }
  const [gx,gy]=GOALS[board],goal=centre(board,gx,gy);
  c.save();c.setLineDash([5,3]);c.lineWidth=2;rect(c,goal.x-23,goal.y-23,46,46,'#f5e7c9','#987043');c.restore();text(c,'接收',goal.x,goal.y,12,'#927044');
  for(const [x,y]of WALLS[board]){const p=centre(board,x,y);rect(c,p.x-25,p.y-25,50,50,'#a28c74','#746149',5);text(c,'固定',p.x,p.y,12,'#f7ebd2');}
 }
 // Dashed destinations describe one-step commands, including the other chamber.
 for(const p of options)for(const group of p.points)for(const [x,y]of group.cells){
  if(!inside(group.board,x,y))continue;const pt=centre(group.board,x,y);
  c.save();c.setLineDash([4,4]);c.lineWidth=1.5;c.globalAlpha=.9;c.strokeStyle=p.legal?'#907044':'#ac644a';c.strokeRect(pt.x-20,pt.y-20,40,40);c.restore();
  text(c,p.legal?({left:'←',right:'→',up:'↑',down:'↓'}[p.key]):'×',pt.x,pt.y+13,15,p.legal?'#8a6b44':'#a05b46');
 }
 if(s.last?.id==='probes')for(const p of s.last.before){const pt=centre(p.board,p.x,p.y);c.save();c.strokeStyle='#9d8260';c.setLineDash([2,4]);c.beginPath();c.arc(pt.x,pt.y,20,0,Math.PI*2);c.stroke();c.restore();}
 for(const g of s.gates){
  const d=gateDefinition(g.id),b=BOARDS[d.board],points=gateCells(g),x=b.x+g.x*b.u+3,y=b.y+g.y*b.u+3,w=(d.axis==='horizontal'?2:1)*b.u-6,h=(d.axis==='vertical'?2:1)*b.u-6;
  c.lineWidth=selected===g.id?3:1.5;rect(c,x,y,w,h,'#b99a78',selected===g.id?'#62452f':'#896c4e',9);
  c.save();c.strokeStyle='#e0c7a4';c.setLineDash([3,4]);c.strokeRect(x+5,y+5,w-10,h-10);c.restore();text(c,d.mark,x+w/2,y+h/2,27,'#594631');
  for(const [gx,gy]of points)hits.push({id:g.id,x:b.x+gx*b.u,y:b.y+gy*b.u,w:b.u,h:b.u});
 }
 for(const p of s.probes){
  const b=BOARDS[p.board],pt=centre(p.board,p.x,p.y);
  c.lineWidth=selected==='probes'?3:1.5;rect(c,pt.x-22,pt.y-22,44,44,'#ddbd85',selected==='probes'?'#6f4b2f':'#a17a4d',15);
  text(c,p.board==='upper'?'A':'B',pt.x,pt.y-3,18,'#6c4c32');text(c,'↔↕',pt.x,pt.y+13,10,'#80613b');
  hits.push({id:'probes',x:b.x+p.x*b.u,y:b.y+p.y*b.u,w:b.u,h:b.u});
 }
 c.lineWidth=1;rect(c,33,569,294,69,'#e8d2ac','#ac8b63');
 text(c,selected==='probes'?'A · B 始终绑定，不会先锁住一枚':def?`${def.name} · 只许 ${def.mark}`:'点选探针或挡板，看一步终点幽影',180,585,12);
 const blocked=options.find(p=>!p.legal&&!p.reason.includes('越界'))||options.find(p=>!p.legal);
 const arrow={left:'←',right:'→',up:'↑',down:'↓'};
 text(c,blocked?`${arrow[blocked.key]}：${blocked.reason.split('（')[0]}`:'虚线箭头是可走终点；× 是被挡或越界',180,607,11);
 text(c,'虚线看下一格 · 全程验路径 · 免费撤销',180,627,11);
 return hits;
}
export const solution=[
 {type:'slide',id:'probes',dx:-1,dy:0},
 {type:'slide',id:'upper-gate',dx:0,dy:-1},
 {type:'slide',id:'lower-gate',dx:2,dy:0},
 {type:'slide',id:'probes',dx:0,dy:2},
 {type:'slide',id:'probes',dx:2,dy:0},
 {type:'slide',id:'probes',dx:0,dy:-1},
 {type:'slide',id:'probes',dx:2,dy:0}
];
export const game={
 id:'probes',title:'双探针联动',kicker:'跨舱同步 · 独立挡板 · 退一步让路',height:650,create,reduce,complete,draw,pointer,controls,solution,
 goal:'把两枚绑定探针同时送进各自接收框。两舱互不接触；同一条方向指令让两枚同向、同距移动。',
 instructions:['点任一探针会选中整组；沿单一方向拖动，或用下方一格按钮。','探针只许同步平移，不能拆开、旋转或先锁停一枚。任一边被挡，两枚整步拒绝。','上舱挡板只许上下，下舱挡板只许左右；可拖动，也可点选后按按钮。','探针和挡板都检查整段路径，不可抬过墙、挡板或探针。固定隔墙不动。','所有规则从开局可见，没有后续阶段；免费撤销与重来恢复完整状态。'],
 status:s=>complete(s)?'A、B 同时抵达；你为两处空间找到了同一条路。':'两枚尚未同时抵达 · 两舱共同决定每一步',
 hint:s=>s.gates.find(g=>g.id==='upper-gate').y===1?'上舱竖挡板想向上让路时，终点是谁？离接收框更近不一定先有路。':s.gates.find(g=>g.id==='lower-gate').x<3?'上舱底部已经让开；同一条绕行路在下舱还被谁占着？':'同时看两舱：底部通过隔墙以后，哪一格允许两枚一起向上？',
 finish:'两枚探针同时回应。你先退开，再让两处独立挡板让路，终于找到了共同可走的路径。',
 describe:s=>({boards:BOARDS,goals:GOALS,walls:WALLS,probes:s.probes,gates:s.gates.map(g=>({...g,...gateDefinition(g.id),x:g.x,y:g.y,cells:gateCells(g)})),binding:'same direction and distance; atomic rejection; never locks',permissions:{probes:'orthogonal translation together',upperGate:'vertical only',lowerGate:'horizontal only'},previews:['probes','upper-gate','lower-gate'].map(id=>({id,commands:previews(s,id)}))})
};
