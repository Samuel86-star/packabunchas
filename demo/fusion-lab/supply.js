import {FRIENDS} from '../levels.js';
import {makePainter} from '../competitor-lab/paint.js';
import {foods as baseFoods,rotated,hexBoard,hexPieces,validHex} from './breakfast.js';

export const containers=[
 {id:'rect',name:'方食盒',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],color:['#d1b28b','#a27c50']},
 {id:'long',name:'长条盒',cells:[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0]],color:['#c5b0c5','#957895']},
 {id:'elbow',name:'折角盒',cells:[[0,0],[0,1],[0,2],[1,2],[2,2],[3,2]],color:['#c7c494','#949461']},
];
export const cargo=baseFoods.map(i=>({...i,cold:['milk','berry'].includes(i.id)}));
export const residents=[{...FRIENDS[0],id:'friendA',kind:'friend'},{...FRIENDS[1],id:'friendB',kind:'friend'}];
export const cooler={id:'cooler',name:'保温模块',cells:[[0,0],[1,0],[0,1],[1,1]],color:['#a8b5a7','#788a75'],kind:'cooler'};
export const COLD_PORTS=[[2,0],[1,2],[-1,1],[0,-1]];
const key=c=>c.join(','),clone=s=>structuredClone(s),reject=(state,message)=>({state,message});
const item=id=>[...containers,...residents,cooler].find(i=>i.id===id);
export const cellsAt=(i,p)=>rotated(i.cells,p.r).map(([x,y])=>[x+p.x,y+p.y]);
export function outerItems(s){return [...containers.filter(c=>s.boxes.includes(c.id)),cooler,...residents];}
export function validFood(s,id,p){
 const f=cargo.find(i=>i.id===id),box=containers.find(b=>b.id===p?.box);
 if(!f||!box||!s.boxes.includes(box.id)||![p.x,p.y,p.r].every(Number.isInteger)||p.r<0||p.r>3)return false;
 const allowed=new Set(box.cells.map(key)),taken=new Set(cargo.filter(i=>i.id!==id&&s.food[i.id]?.box===p.box).flatMap(i=>cellsAt(i,s.food[i.id]).map(key)));
 return cellsAt(f,p).every(c=>allowed.has(key(c))&&!taken.has(key(c)));
}
export function validOuter(s,id,p){
 const i=outerItems(s).find(i=>i.id===id);
 if(!i||!p||![p.x,p.y,p.r].every(Number.isInteger)||p.r<0||p.r>3)return false;
 const taken=new Set(outerItems(s).filter(i=>i.id!==id&&s.outer[i.id]).flatMap(i=>cellsAt(i,s.outer[i.id]).map(key)));
 return cellsAt(i,p).every(([x,y])=>x>=0&&x<6&&y>=0&&y<4&&!taken.has(key([x,y])));
}
export function portCell(s){const p=s.outer.cooler;if(!p)return null;return COLD_PORTS[p.r].map((v,i)=>v+(i?p.y:p.x));}
export function powered(s){return hexPieces.every(i=>s.hex[i.id]&&validHex(s.hex,i.id,s.hex[i.id]));}
export function connectedBox(s){const at=portCell(s);if(!at)return null;return containers.find(b=>s.boxes.includes(b.id)&&s.outer[b.id]&&cellsAt(b,s.outer[b.id]).some(c=>key(c)===key(at)))?.id??null;}
export function coldReady(s){const box=connectedBox(s);return powered(s)&&cargo.filter(i=>i.cold).every(i=>s.food[i.id]?.box===box);}
export function complete(s){return s.boxes.length===2&&outerItems(s).every(i=>s.outer[i.id]&&validOuter(s,i.id,s.outer[i.id]))&&cargo.every(i=>s.food[i.id]&&validFood(s,i.id,s.food[i.id]))&&coldReady(s);}
export function create(){return {view:'choose',boxes:[],focus:null,food:{},outer:{},hex:{},turns:{}};}
export function reduce(s,a){
 if(!a||typeof a.type!=='string')return reject(s,'选择要安排的物件。');
 if(a.type==='view'){
  if(!['choose','food','hex','space'].includes(a.view))return reject(s,'这个位置还不能打开。');
  if(a.view==='food'&&!s.boxes.includes(a.box))return reject(s,'先选用这个食盒。');
  if(a.view===s.view&&(a.view!=='food'||a.box===s.focus))return reject(s,'已经在这里了。');
  return {state:{...s,view:a.view,focus:a.view==='food'?a.box:s.focus},history:false,message:a.view==='space'?'模块的金色插口只接一个盒子；冷藏物资要在那个盒子里。':a.view==='hex'?'装好固定方向的六边蓄冷片，才会给接口供冷。':'按形状分配；带雪花的牛奶和莓果需要接上保温模块。'};
 }
 if(a.type==='choose'){
  if(!containers.some(b=>b.id===a.id))return reject(s,'没有这个食盒。');
  const next=clone(s),had=s.boxes.includes(a.id);
  if(!had&&s.boxes.length===2)return reject(s,'本次只带两个盒子。先收起一个，再换另一个。');
  if(had){next.boxes=next.boxes.filter(id=>id!==a.id);delete next.outer[a.id];for(const [id,p]of Object.entries(next.food))if(p.box===a.id)delete next.food[id];if(next.focus===a.id)next.focus=null;}
  else next.boxes.push(a.id);
  return {state:next,message:had?'已收起食盒，盒内物资完整退回备货区；撤销可恢复。':'已选用。容量相同，轮廓会改变装法和外部占位。'};
 }
 if(a.type==='rotate'){
  const domain=a.domain,id=a.id;if(!['food','outer'].includes(domain))return reject(s,'六边蓄冷片方向固定。');
  const i=domain==='food'?cargo.find(i=>i.id===id):outerItems(s).find(i=>i.id===id);if(!i)return reject(s,'先选中物件。');
  const old=s[domain][id],r=((old?.r??s.turns[id]??0)+1)%4;
  if(old)return reduce(s,{type:'place',domain,id,pose:{...old,r}});
  const next=clone(s);next.turns[id]=r;return {state:next,message:'转过90°，形状不变；金点是放置锚点。'};
 }
 if(a.type==='place'){
  const {domain,id,pose}=a,items=domain==='outer'?outerItems(s):domain==='food'?cargo:domain==='hex'?hexPieces:null;
  if(!items?.some(i=>i.id===id))return reject(s,'这个物件不属于当前操作。');
  if(pose===null){if(!s[domain][id])return reject(s,'它已在准备区。');const next=clone(s);delete next[domain][id];return {state:next,message:'已移回准备区，其他物件保持原位。'};}
  const ok=domain==='outer'?validOuter(s,id,pose):domain==='food'?validFood(s,id,pose):validHex(s.hex,id,pose);
  if(!ok)return reject(s,'这里会越界、重叠或落在盒子缺口里。');
  if(JSON.stringify(s[domain][id])===JSON.stringify(pose))return reject(s,'位置没有变化。');
  const next=clone(s);next[domain][id]={...pose};if(domain!=='hex')next.turns[id]=pose.r;
  return {state:next,message:domain==='food'?'物资已装入；冷藏物资可以先放下，但出发前必须接通保温。':domain==='hex'?'蓄冷片已嵌入。':'已摆好；检查模块插口接到了谁。'};
 }
 return reject(s,'这个动作不可用。');
}

const board={x:36,y:55,u:48},hexOrigin={x:180,y:165,u:37};
const hexPoint=(q,r)=>({x:hexOrigin.x+Math.sqrt(3)*37*(q+r/2),y:hexOrigin.y+55.5*r});
function hexFrom(p){const dx=p.x-180,dy=p.y-165,q=(Math.sqrt(3)/3*dx-dy/3)/37,r=dy/55.5;let x=Math.round(q),z=Math.round(r),y=Math.round(-q-r);if(Math.abs(x-q)>Math.abs(y+q+r)&&Math.abs(x-q)>Math.abs(z-r))x=-y-z;else if(Math.abs(z-r)>Math.abs(y+q+r))z=-x-y;return {q:x,r:z};}
const domain=s=>s.view==='space'?'outer':s.view==='food'?'food':'hex';
const itemsFor=s=>s.view==='space'?outerItems(s):s.view==='food'?cargo:hexPieces;
function foodBoard(s){const b=containers.find(b=>b.id===s.focus);if(!b)return null;const w=Math.max(...b.cells.map(c=>c[0]))+1;return {x:180-w*42/2,y:75,u:42,id:b.id};}
export function pointer(s,e){
 if(s.view==='choose'){const chosen=e.hit?.split(':');return chosen?.[0]==='choose'?{selected:null,action:{type:'choose',id:chosen[1]}}:{selected:null};}
 const items=itemsFor(s),picked=items.some(i=>i.id===e.hit)?e.hit:null;
 if(!e.drag&&picked)return {selected:picked};
 const id=e.drag?picked:e.selected;if(!items.some(i=>i.id===id))return {selected:null};
 const d=domain(s),old=s[d][id];
 if(e.drag&&e.to.y>=(s.view==='space'?280:s.view==='food'?250:300))return {selected:id,action:{type:'place',domain:d,id,pose:null}};
 if(d==='hex'){const p=hexFrom(e.to);if(e.drag&&old){const from=hexFrom(e.from);p.q-=from.q-old.q;p.r-=from.r-old.r;}return {selected:id,action:{type:'place',domain:d,id,pose:p}};}
 const b=d==='outer'?board:foodBoard(s);if(!b)return {selected:id};
 let x=Math.floor((e.to.x-b.x)/b.u),y=Math.floor((e.to.y-b.y)/b.u);
 if(e.drag&&old&& (d==='outer'||old.box===s.focus)){x-=Math.floor((e.from.x-b.x)/b.u)-old.x;y-=Math.floor((e.from.y-b.y)/b.u)-old.y;}
 else {const anchor=rotated(items.find(i=>i.id===id).cells,old?.r??s.turns[id]??0)[0];x-=anchor[0];y-=anchor[1];}
 const pose={x,y,r:old?.r??s.turns[id]??0};if(d==='food')pose.box=s.focus;
 return {selected:id,action:{type:'place',domain:d,id,pose}};
}

function paint(c){
 return {
 text(t,x,y,size=14,color='#604730'){c.font=`${size}px Journal,serif`;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;const m=c.measureText(t);c.fillText(t,x,y+((m.actualBoundingBoxAscent||size*.8)-(m.actualBoundingBoxDescent||size*.1))/2);},
 rect(x,y,w,h,fill='#ead6b1',chosen=false,r=8){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();c.strokeStyle=chosen?'#76502f':'#b6976a';c.lineWidth=chosen?3:1;c.stroke();},
 };
}
function hex(c,x,y,u){c.beginPath();for(let i=0;i<6;i++){const a=(i*60-30)*Math.PI/180;const at=[x+u*Math.cos(a),y+u*Math.sin(a)];if(i)c.lineTo(...at);else c.moveTo(...at);}c.closePath();}
const bounds=cells=>[Math.max(...cells.map(c=>c[0]))+1,Math.max(...cells.map(c=>c[1]))+1];
export function draw(c,s,{selected}){
 const {text,rect}=paint(c),hits=[],body=makePainter(c);
 const hit=(id,x,y,w,h)=>hits.push({id,x,y,w,h});
 function shape(i,cells,x,y,u,chosen=false){
  if(i.kind==='friend')body(i,cells,x,y,u,{chosen});
  else for(const [dx,dy]of cells){rect(x+dx*u+1,y+dy*u+1,u-2,u-2,Array.isArray(i.color)?i.color[0]:typeof i.color==='string'?i.color:'#b6bb91',chosen,4);if(i.mark)text(i.mark,x+(dx+.5)*u,y+(dy+.5)*u,Math.min(14,u*.5));}
  if(chosen){const [dx,dy]=cells[0];c.beginPath();c.arc(x+(dx+.18)*u,y+(dy+.18)*u,3.2,0,Math.PI*2);c.fillStyle='#fff0b0';c.fill();c.strokeStyle='#79522e';c.stroke();}
 }
 function tray(items,poses,y){items.forEach((i,n)=>{const x=23+n%3*108,yy=y+Math.floor(n/3)*100;rect(x,yy,98,91,'#e6d0aa',selected===i.id);text(i.name+(i.cold?' ❄':''),x+49,yy+76,11);const pose=poses[i.id],isHere=pose&&(s.view!=='food'||pose.box===s.focus);if(isHere){text('已安排',x+49,yy+35,12);return;}const cells=rotated(i.cells,pose?.r??s.turns[i.id]??0),[w,h]=bounds(cells),u=Math.min(23,80/w,50/h);shape(i,cells,x+(98-w*u)/2,yy+8+(50-h*u)/2,u,selected===i.id);if(pose&&s.view==='food')text('在另一个盒中',x+49,yy+61,10);hit(i.id,x,yy,98,91);});}
 if(s.view==='choose'){
  text('远航补给 · 三种盒子选两种',180,26,17);text('同样六格容量，不同轮廓与占位',180,53,12);
  containers.forEach((box,n)=>{const y=80+n*125,chosen=s.boxes.includes(box.id);rect(23,y,314,111,'#e8d4ae',chosen);const [w,h]=bounds(box.cells),u=Math.min(22,120/w,66/h);shape(box,box.cells,43+(120-w*u)/2,y+15+(66-h*u)/2,u);text(box.name,245,y+30,16);text(chosen?'已选用 · 点此收起':'点此选用',245,y+64,12);text('6格',245,y+88,11);hit('choose:'+box.id,23,y,314,111);});
  text('牛奶与莓果需要冷藏 · 其余为干粮',180,488,13);text('收起食盒会把其中物资退回，随时可撤销',180,516,11);
 }else if(s.view==='food'){
  const box=containers.find(b=>b.id===s.focus),b=foodBoard(s);text(box?`${box.name} · 在轮廓内安排物资`:'先选用食盒',180,27,16);if(!box)return hits;
  text('缺口不能放 · 金点对准目标格',180,51,12);
  for(const [x,y]of box.cells){rect(b.x+x*42,b.y+y*42,41,41,'#f4e2bf');hit(`foodcell:${x}:${y}`,b.x+x*42,b.y+y*42,42,42);}
  for(const f of cargo){const p=s.food[f.id];if(!p||p.box!==box.id)continue;const cells=rotated(f.cells,p.r);shape(f,cells,b.x+p.x*42,b.y+p.y*42,42,selected===f.id);for(const [x,y]of cells)hit(f.id,b.x+(p.x+x)*42,b.y+(p.y+y)*42,42,42);}
  text('备货区 · 可从另一盒直接取来重新分配',180,237,12);tray(cargo,s.food,261);
  const coldIn=cargo.filter(f=>f.cold&&s.food[f.id]?.box===box.id).length;
  text(coldIn?`本盒有 ${coldIn} 项冷藏物资，外部必须接模块`:'本盒尚未放入冷藏物资',180,489,13);
 }else if(s.view==='space'){
  text('远航生活台 · 模块插口接一只食盒',180,25,15);
  for(let y=0;y<4;y++)for(let x=0;x<6;x++){rect(board.x+x*48,board.y+y*48,47,47,'#f1dfb8');hit(`outercell:${x}:${y}`,board.x+x*48,board.y+y*48,48,48);}
  for(const i of outerItems(s)){const p=s.outer[i.id];if(!p)continue;const cells=rotated(i.cells,p.r),x=36+p.x*48,y=55+p.y*48;shape(i,cells,x,y,48,selected===i.id);for(const [dx,dy]of cells)hit(i.id,x+dx*48,y+dy*48,48,48);
   if(containers.includes(i)){const [,h]=bounds(cells),rows=Array.from({length:h},(_,row)=>({row,xs:cells.filter(c=>c[1]===row).map(c=>c[0])})).sort((a,b)=>b.xs.length-a.xs.length||Math.abs(a.row-(h-1)/2)-Math.abs(b.row-(h-1)/2)),label=rows[0];text(i.name,x+(Math.min(...label.xs)+Math.max(...label.xs)+1)*24,y+(label.row+.5)*48,12);const cold=cargo.some(f=>f.cold&&s.food[f.id]?.box===i.id);if(cold)text('❄',x+(cells[0][0]+.5)*48,y+(cells[0][1]+.7)*48,17);}
   if(i.id==='cooler'){text(powered(s)?'蓄冷完成':'待装冷片',x+48,y+48,12);const out=COLD_PORTS[p.r],inside=[[1,0],[1,1],[0,1],[0,0]][p.r],cx=x+(inside[0]+out[0]+1)*24,cy=y+(inside[1]+out[1]+1)*24;c.beginPath();c.arc(cx,cy,8,0,Math.PI*2);c.fillStyle=powered(s)?'#edcf79':'#b7a17d';c.fill();c.strokeStyle='#79522e';c.lineWidth=2;c.stroke();}
  }
  text('准备区 · 容器外形与伙伴真实争用空间',180,274,12);tray(outerItems(s),s.outer,297);
  const linked=containers.find(b=>b.id===connectedBox(s));text(linked?`插口接入：${linked.name} · ${powered(s)?'有冷源':'冷片未装满'}`:'插口还没有对准食盒',180,518,12);
 }else{
  text('装配保温模块 · 三片方向固定',180,27,16);text('拼满才供冷，外部插口仍需接对盒子',180,52,12);
  for(const [q,r]of hexBoard){const at=hexPoint(q,r);hex(c,at.x,at.y,36);c.fillStyle='#f1dfb8';c.fill();c.strokeStyle='#9d8059';c.lineWidth=2;c.stroke();hit(`hexcell:${q}:${r}`,at.x-22,at.y-25,44,50);}
  for(const i of hexPieces){const p=s.hex[i.id];if(!p)continue;for(const [q,r]of i.cells){const at=hexPoint(q+p.q,r+p.r);hex(c,at.x,at.y,35);c.fillStyle=i.color;c.fill();c.strokeStyle=selected===i.id?'#704b2d':'#927c5f';c.lineWidth=selected===i.id?3:1;c.stroke();text('❄',at.x,at.y,17);hit(i.id,at.x-22,at.y-25,44,50);}}
  text('只平移，不旋转或翻面',180,284,13);
  hexPieces.forEach((i,n)=>{const x=23+n*108,y=315;rect(x,y,98,120,'#e6d0aa',selected===i.id);text(i.name,x+49,y+101,12);if(s.hex[i.id]){text('已装配',x+49,y+43,12);return;}for(const [q,r]of i.cells){hex(c,x+29+Math.sqrt(3)*18*(q+r/2),y+31+27*r,17);c.fillStyle=i.color;c.fill();c.strokeStyle='#8f7957';c.stroke();}hit(i.id,x,y,98,120);});
  text(powered(s)?'冷源已就绪 · 回生活台接上食盒':'少一片，模块就不能为冷藏物资供冷',180,481,13);
 }
 return hits;
}
export function controls(s,selected){const d=domain(s),valid=s.view!=='choose'&&itemsFor(s).some(i=>i.id===selected);return [
 {id:'view-choose',label:'选择／更换食盒',action:{type:'view',view:'choose'},disabled:s.view==='choose'},
 ...s.boxes.map(id=>({id:'view-'+id,label:'打开'+item(id).name,action:{type:'view',view:'food',box:id},disabled:s.view==='food'&&s.focus===id})),
 {id:'view-space',label:'安排生活台',action:{type:'view',view:'space'},disabled:s.view==='space'||s.boxes.length!==2},
 {id:'view-hex',label:'装配保温模块',action:{type:'view',view:'hex'},disabled:s.view==='hex'},
 {id:'rotate',label:'旋转90° ↻',quick:true,action:{type:'rotate',domain:d,id:selected},disabled:!valid||d==='hex'},
 {id:'return',label:'移回准备区',quick:true,action:{type:'place',domain:d,id:selected,pose:null},disabled:!valid||!s[d]?.[selected]},
 ];}
const place=(domain,id,pose)=>({type:'place',domain,id,pose});
const hexSolution=[place('hex','leaf',{q:0,r:0}),place('hex','stem',{q:-1,r:0}),place('hex','seed',{q:0,r:-1})];
export const solution=[
 {type:'choose',id:'rect'},{type:'choose',id:'elbow'},
 place('food','bread',{box:'rect',x:0,y:0,r:0}),place('food','carrot',{box:'elbow',x:0,y:1,r:0}),place('food','milk',{box:'rect',x:0,y:1,r:0}),place('food','pear',{box:'elbow',x:2,y:2,r:0}),place('food','berry',{box:'rect',x:2,y:1,r:0}),place('food','egg',{box:'elbow',x:0,y:0,r:0}),
 ...hexSolution,
 place('outer','rect',{x:0,y:0,r:1}),place('outer','elbow',{x:2,y:0,r:2}),place('outer','cooler',{x:2,y:1,r:2}),place('outer','friendA',{x:4,y:1,r:0}),place('outer','friendB',{x:0,y:3,r:0}),
];
export const alternateSolution=[
 {type:'choose',id:'rect'},{type:'choose',id:'long'},
 place('food','bread',{box:'long',x:0,y:0,r:0}),place('food','carrot',{box:'rect',x:0,y:0,r:0}),place('food','milk',{box:'rect',x:1,y:0,r:0}),place('food','pear',{box:'long',x:3,y:0,r:0}),place('food','berry',{box:'rect',x:2,y:1,r:0}),place('food','egg',{box:'long',x:5,y:0,r:0}),
 ...hexSolution,
 place('outer','rect',{x:1,y:0,r:0}),place('outer','long',{x:0,y:3,r:0}),place('outer','cooler',{x:4,y:0,r:2}),place('outer','friendA',{x:0,y:0,r:0}),place('outer','friendB',{x:2,y:2,r:0}),
];
export const game={id:'supply',title:'远航补给',kicker:'选容器 × 分配物资 × 保温连接',height:550,goal:'带上两只食盒和全部物资，安顿伙伴；牛奶与莓果都要接通唯一的保温接口。',finish:'物资和冷源已接好，两位伙伴可以安心出发。',create,reduce,complete,draw,pointer,controls,
 instructions:['先从三种不同轮廓中选两只盒子；同样容量不等于同样装法。','打开食盒，点物资再点空格，金点对准落点；也能拖动，不能切开或重叠。','牛奶和莓果带雪花：需要放进接上保温模块金色插口的那个盒子。','保温模块里的六边片方向固定；装满后供冷。外部模块可以旋转改变接口朝向。','只要全部摆放合法且冷藏接通就完成，不限定唯一布局。免费撤销恢复换盒和全部内部物资。'],
 status:s=>`食盒 ${s.boxes.length}/2 · 物资 ${Object.keys(s.food).length}/6 · ${coldReady(s)?'冷藏就绪':'冷藏待连接'}`,
 hint:s=>s.view==='choose'?'长条盒没有转角：弯曲物资只能安排到另一盒。先看物资形状，再选容器。':s.view==='food'?'牛奶与莓果可以集中在同一盒，另一盒留给干粮。保温接口只有一个。':s.view==='hex'?'三叶片需要向右和右下展开；另外两片朝向固定。':'金色接口只能接一格相邻位置。先决定哪个盒子装冷藏物资，再把模块的接口对准它。',
 solution,solutions:[solution,alternateSolution],describe:s=>({outerBoard:board,foodBoard:foodBoard(s),port:portCell(s),connected:connectedBox(s),powered:powered(s),hexOrigin,chosenContainers:s.boxes}),
};
