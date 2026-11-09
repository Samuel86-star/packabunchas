import {FRIENDS} from '../levels.js';
import {makePainter} from '../competitor-lab/paint.js';

const rectangle=(w,h)=>Array.from({length:w*h},(_,i)=>[i%w,Math.floor(i/w)]);
export const objects=[
 {id:'boxA',name:'晨光食盒',cells:rectangle(3,2),color:'#bc9569',kind:'box'},
 {id:'boxB',name:'星纹食盒',cells:rectangle(3,2),color:'#b6a3bd',kind:'box'},
 {id:'stand',name:'育苗架',cells:rectangle(2,2),color:'#acb782',kind:'stand'},
 {...FRIENDS[0],id:'friendA',kind:'friend'},
 {...FRIENDS[1],id:'friendB',kind:'friend'},
];
export const foods=[
 {id:'bread',name:'面包',cells:[[0,0],[1,0],[2,0]],color:'#c99d67',mark:'麦'},
 {id:'carrot',name:'胡萝卜',cells:[[0,0],[0,1],[1,1]],color:'#cc8c68',mark:'根'},
 {id:'milk',name:'牛奶',cells:[[0,0],[1,0]],color:'#e9dfc9',mark:'奶'},
 {id:'pear',name:'香梨',cells:[[0,0],[1,0]],color:'#b9c58b',mark:'梨'},
 {id:'berry',name:'莓果',cells:[[0,0]],color:'#c794a2',mark:'莓'},
 {id:'egg',name:'鸡蛋',cells:[[0,0]],color:'#dfc486',mark:'蛋'},
];
export const hexBoard=[[0,0],[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
export const hexPieces=[
 {id:'leaf',name:'三叶片',cells:[[0,0],[1,0],[0,1]],color:'#9aaf87'},
 {id:'stem',name:'直枝片',cells:[[0,0],[0,1]],color:'#ccac75'},
 {id:'seed',name:'横芽片',cells:[[0,0],[1,0]],color:'#b7a1b5'},
];
export function rotated(cells,r=0){
 let out=cells.map(p=>[...p]);for(let n=0;n<((r%4)+4)%4;n++)out=out.map(([x,y])=>[-y,x]);
 const x=Math.min(...out.map(p=>p[0])),y=Math.min(...out.map(p=>p[1]));return out.map(p=>[p[0]-x,p[1]-y]);
}
const mapCells=(piece,p)=>rotated(piece.cells,p.r).map(([x,y])=>[x+p.x,y+p.y]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const integer=v=>Number.isInteger(v);
function validSquare(items,poses,id,p,w,h,scope){
 if(!p||![p.x,p.y,p.r].every(integer)||p.r<0||p.r>3)return false;
 const item=items.find(i=>i.id===id);if(!item)return false;
 const taken=new Set(items.filter(i=>i.id!==id&&poses[i.id]&&(!scope||poses[i.id].box===scope)).flatMap(i=>mapCells(i,poses[i.id]).map(String)));
 return mapCells(item,p).every(([x,y])=>x>=0&&y>=0&&x<w&&y<h&&!taken.has([x,y].join(',')));
}
export function validHex(poses,id,p){
 const item=hexPieces.find(i=>i.id===id);if(!item||!p||![p.q,p.r].every(integer))return false;
 const allowed=new Set(hexBoard.map(String)),taken=new Set(hexPieces.filter(i=>i.id!==id&&poses[i.id]).flatMap(i=>i.cells.map(([q,r])=>[q+poses[i.id].q,r+poses[i.id].r].join(','))));
 return item.cells.every(([q,r])=>allowed.has([q+p.q,r+p.r].join(','))&&!taken.has([q+p.q,r+p.r].join(',')));
}
export function create(){return {view:'space',outer:{},food:{},hex:{},turns:{}};}
const count=(s,box)=>foods.filter(i=>s.food[i.id]?.box===box).reduce((n,i)=>n+i.cells.length,0);
const allFood=s=>foods.every(i=>s.food[i.id]&&['boxA','boxB'].includes(s.food[i.id].box)&&validSquare(foods,s.food,i.id,s.food[i.id],3,2,s.food[i.id].box));
const allHex=s=>hexPieces.every(i=>s.hex[i.id]&&validHex(s.hex,i.id,s.hex[i.id]));
export function complete(s){return objects.every(i=>s.outer[i.id]&&validSquare(objects,s.outer,i.id,s.outer[i.id],6,4))&&allFood(s)&&allHex(s);}
const fail=(s,message)=>({state:s,message});
export function reduce(s,a){
 if(!a||typeof a.type!=='string')return fail(s,'请选择物件。');
 if(a.type==='view')return ['space','food','hex'].includes(a.view)&&a.view!==s.view?{state:{...s,view:a.view},message:({space:'食盒、架子和伙伴共用这块空间。',food:'六样物资，分别安排到两个食盒里。',hex:'三片朝向固定，用六边邻接拼满育苗架。'})[a.view],history:false}:fail(s,'已经在这里了。');
 if(a.type==='place'){
  const {domain,id,pose}=a;let items,key,w,h;
  if(domain==='outer'){items=objects;key='outer';w=6;h=4;}else if(domain==='food'){items=foods;key='food';w=3;h=2;}else if(domain==='hex'){items=hexPieces;key='hex';}else return fail(s,'这个对象不能这样移动。');
  if(!items.some(i=>i.id===id))return fail(s,'没有这个物件。');
  if(pose===null){if(!s[key][id])return fail(s,'它已在准备区。');const next=structuredClone(s);delete next[key][id];return {state:next,message:'已移回准备区，其余安排保留。'};}
  if(key==='food'&&!['boxA','boxB'].includes(pose?.box))return fail(s,'食物要放在两个食盒里。');
  const ok=key==='hex'?validHex(s.hex,id,pose):validSquare(items,s[key],id,pose,w,h,key==='food'?pose?.box:null);
  if(!ok)return fail(s,key==='hex'?'这片会越出蜂巢，或盖到另一片。朝向不能改变。':'这里放不下：检查边界、形状和已占用的位置。');
  if(equal(s[key][id],pose))return fail(s,'位置没有改变。');
  const next=structuredClone(s);next[key][id]={...pose};if(key!=='hex')next.turns[id]=pose.r;
  return {state:next,message:key==='outer'?'已安顿，看看剩下的空间。':key==='food'?`已放入${pose.box==='boxA'?'晨光':'星纹'}食盒；剩余位置也要留给其他物资。`:'六边片已嵌入，朝向保持不变。'};
 }
 if(a.type==='rotate'){
  const item=[...objects,...foods].find(i=>i.id===a.id);if(!item)return fail(s,'育苗片朝向固定，不能旋转。');
  const key=objects.includes(item)?'outer':'food',old=s[key][a.id],r=((old?.r??s.turns[a.id]??0)+1)%4;
  if(old)return reduce(s,{type:'place',domain:key,id:a.id,pose:{...old,r}});
  const next=structuredClone(s);next.turns[a.id]=r;return {state:next,message:'转过90°。形状和数量没有改变。'};
 }
 return fail(s,'这个动作不适用于当前物件。');
}

const dims=c=>[Math.max(...c.map(p=>p[0]))+1,Math.max(...c.map(p=>p[1]))+1];
const squareBoard={x:36,y:52,u:48,w:6,h:4};
const foodBoards=[{id:'boxA',x:24,y:67,u:44},{id:'boxB',x:204,y:67,u:44}];
const hexOrigin={x:180,y:164,u:37};
export function hexPoint(q,r){return {x:hexOrigin.x+Math.sqrt(3)*hexOrigin.u*(q+r/2),y:hexOrigin.y+1.5*hexOrigin.u*r};}
function cubeRound(q,r){let x=Math.round(q),z=Math.round(r),y=Math.round(-q-r);const dx=Math.abs(x-q),dz=Math.abs(z-r),dy=Math.abs(y+q+r);if(dx>dy&&dx>dz)x=-y-z;else if(dz>dy)z=-x-y;return {q:x,r:z};}
function hexFrom(p){const x=p.x-hexOrigin.x,y=p.y-hexOrigin.y;return cubeRound((Math.sqrt(3)/3*x-y/3)/hexOrigin.u,2*y/3/hexOrigin.u);}
function painter(c){
 const text=(t,x,y,size=15,color='#5b4433')=>{c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);};
 const rect=(x,y,w,h,color,selected=false,r=8)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();c.strokeStyle=selected?'#6d4627':'#b28c5f';c.lineWidth=selected?3:1.2;c.stroke();};
 return {text,rect};
}
function hexPath(c,x,y,u){c.beginPath();for(let i=0;i<6;i++){const a=(i*60-30)*Math.PI/180,xx=x+u*Math.cos(a),yy=y+u*Math.sin(a);if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();}
function inHex(x,y,cx,cy,u){const dx=Math.abs(x-cx),dy=Math.abs(y-cy);return dx<=Math.sqrt(3)*u/2&&dy<=u&&Math.sqrt(3)*dy+dx<=Math.sqrt(3)*u;}
export function draw(c,s,{selected}){
 const {text,rect}=painter(c),regions=[],body=makePainter(c);
 function grid(b,w,h){rect(b.x-7,b.y-7,w*b.u+14,h*b.u+14,'#a88861',false,12);for(let y=0;y<h;y++)for(let x=0;x<w;x++){rect(b.x+x*b.u+1,b.y+y*b.u+1,b.u-2,b.u-2,'#f1dfb8',false,4);regions.push({id:`cell:${b.id||'outer'}:${x}:${y}`,x:b.x+x*b.u,y:b.y+y*b.u,w:b.u,h:b.u});}}
 function object(item,cells,x,y,u,chosen){
  const anchor=()=>{if(!chosen)return;const [ax,ay]=cells[0];c.beginPath();c.arc(x+(ax+.2)*u,y+(ay+.2)*u,Math.max(2.5,u*.075),0,Math.PI*2);c.fillStyle='#fff0a9';c.fill();c.strokeStyle='#76512d';c.lineWidth=1;c.stroke();};
  if(item.kind==='friend'){body(item,cells,x,y,u,{chosen});anchor();return;}
  const [w,h]=dims(cells);
  if(item.kind==='box'){
   rect(x+2,y+2,w*u-4,h*u-4,item.color,chosen,8);c.save();c.translate(x,y);const r=s.outer[item.id]?.r??s.turns[item.id]??0;
   const pattern=foods.filter(f=>s.food[f.id]?.box===item.id);
   for(const f of pattern){for(const [fx,fy]of mapCells(f,s.food[f.id])){const original=rectangle(3,2);const index=original.findIndex(p=>p[0]===fx&&p[1]===fy);const [rx,ry]=rotated(original,r)[index];rect(rx*u+u*.15,ry*u+u*.15,u*.7,u*.7,f.color,false,4);text(f.mark,rx*u+u/2,ry*u+u/2,Math.min(13,u*.35));}}
   if(!pattern.length)text('空盒',w*u/2,h*u/2,Math.min(15,u*.48));c.restore();
  }else if(item.kind==='stand'){
   rect(x+2,y+2,w*u-4,h*u-4,'#a6b08a',chosen,8);
   text(allHex(s)?'✿':'◇',x+w*u/2,y+h*u*.42,Math.min(34,u));text(`${Object.keys(s.hex).length}/3`,x+w*u/2,y+h*u*.78,Math.min(13,u*.5));
  }else{
   for(const [xx,yy]of cells){rect(x+xx*u+1,y+yy*u+1,u-2,u-2,item.color,chosen,4);text(item.mark,x+(xx+.5)*u,y+(yy+.5)*u,Math.min(15,u*.55));}
  }
  anchor();
 }
 if(s.view==='space'){
  text('早餐角 · 所有物件都要安顿',180,26,16);grid(squareBoard,6,4);
  for(const i of objects){const p=s.outer[i.id];if(!p)continue;const cells=rotated(i.cells,p.r),x=squareBoard.x+p.x*48,y=squareBoard.y+p.y*48;object(i,cells,x,y,48,selected===i.id);for(const [dx,dy]of cells)regions.push({id:i.id,x:x+dx*48,y:y+dy*48,w:48,h:48});}
  text('准备区 · 选中后按金点落位',180,278,14);
  objects.forEach((i,n)=>{const x=24+(n%3)*108,y=299+Math.floor(n/3)*106;rect(x,y,98,95,'#e6d0aa',selected===i.id,9);text(i.name,x+49,y+78,11);if(s.outer[i.id]){text('已安顿',x+49,y+36,12);return;}const cells=rotated(i.cells,s.turns[i.id]||0),[w,h]=dims(cells),u=Math.min(22,80/w,53/h);object(i,cells,x+(98-w*u)/2,y+8+(53-h*u)/2,u,selected===i.id);regions.push({id:i.id,x,y,w:98,h:95});});
  text('食盒和架子的内容随它们一起移动',180,524,12);
 }else if(s.view==='food'){
  text('把六样物资分进两个食盒',180,25,16);
  for(const b of foodBoards){text(`${b.id==='boxA'?'晨光盒':'星纹盒'} ${count(s,b.id)}/6`,b.x+66,45,13);grid(b,3,2);}
  for(const f of foods){const p=s.food[f.id];if(!p)continue;const b=foodBoards.find(b=>b.id===p.box),cells=rotated(f.cells,p.r);object(f,cells,b.x+p.x*b.u,b.y+p.y*b.u,b.u,selected===f.id);for(const [x,y]of cells)regions.push({id:f.id,x:b.x+(x+p.x)*b.u,y:b.y+(y+p.y)*b.u,w:b.u,h:b.u});}
  text('每格是一份物资 · 不能重叠或切开',180,185,13);
  foods.forEach((f,n)=>{const x=21+n%3*109,y=210+Math.floor(n/3)*114;rect(x,y,100,101,'#e6d0aa',selected===f.id);text(`${f.name} · ${f.cells.length}份`,x+50,y+84,12);if(s.food[f.id]){text('已收好',x+50,y+38,12);return;}const cells=rotated(f.cells,s.turns[f.id]||0),[w,h]=dims(cells),u=Math.min(25,80/w,58/h);object(f,cells,x+(100-w*u)/2,y+8+(58-h*u)/2,u,selected===f.id);regions.push({id:f.id,x,y,w:100,h:101});});
  text('空位数量相同，形状不同也可能放不下',180,473,12);text('回到早餐角，可重新安排两个食盒的位置',180,499,12);
 }else{
  text('蜂巢育苗架 · 三片方向固定',180,27,16);
  for(const [q,r]of hexBoard){const p=hexPoint(q,r);hexPath(c,p.x,p.y,hexOrigin.u-1);c.fillStyle='#f1dfb8';c.fill();c.strokeStyle='#a48557';c.lineWidth=2;c.stroke();regions.push({id:`hexcell:${q}:${r}`,x:p.x-32,y:p.y-37,w:64,h:74,contains:(x,y)=>inHex(x,y,p.x,p.y,37)});}
  for(const i of hexPieces){const p=s.hex[i.id];if(!p)continue;for(const [q,r]of i.cells){const at=hexPoint(q+p.q,r+p.r);hexPath(c,at.x,at.y,35);c.fillStyle=i.color;c.fill();c.strokeStyle=selected===i.id?'#69462c':'#7a6846';c.lineWidth=selected===i.id?3:1;c.stroke();text('✿',at.x,at.y,20);regions.push({id:i.id,x:at.x-32,y:at.y-37,w:64,h:74,contains:(x,y)=>inHex(x,y,at.x,at.y,37)});}}
  text('不旋转、不翻面 · 只改变落点',180,282,13);
  hexPieces.forEach((i,n)=>{const x=22+n*110,y=310;rect(x,y,98,127,'#e6d0aa',selected===i.id);text(i.name,x+49,y+107,12);if(s.hex[i.id]){text('已嵌入',x+49,y+47,12);return;}const u=19;for(const [q,r]of i.cells){const xx=x+29+Math.sqrt(3)*u*(q+r/2),yy=y+32+1.5*u*r;hexPath(c,xx,yy,u-1);c.fillStyle=i.color;c.fill();c.strokeStyle='#8c724f';c.stroke();}regions.push({id:i.id,x,y,w:98,h:127});});
  text('拼满后，育苗架仍占早餐角的四格',180,475,13);text('空间里摆好了，还要检查内部是否完整',180,503,12);
 }
 return regions;
}
function currentDomain(s){return s.view==='space'?'outer':s.view==='food'?'food':'hex';}
function currentItems(s){return s.view==='space'?objects:s.view==='food'?foods:hexPieces;}
export function pointer(s,e){
 const items=currentItems(s),pick=items.some(i=>i.id===e.hit)?e.hit:null;
 if(!e.drag&&pick)return {selected:pick};
 const id=e.drag?pick:e.selected;if(!items.some(i=>i.id===id))return {selected:null};
 const domain=currentDomain(s),old=s[domain][id];
 if(domain==='hex'){
  const pos=hexFrom(e.to);if(e.drag&&old){const at=hexFrom(e.from);pos.q-=at.q-old.q;pos.r-=at.r-old.r;}
  if(e.drag&&e.to.y>290)return {selected:id,action:{type:'place',domain,id,pose:null}};
  return {selected:id,action:{type:'place',domain,id,pose:pos}};
 }
 const b=domain==='outer'?squareBoard:foodBoards.find(b=>e.to.x>=b.x-5&&e.to.x<b.x+b.u*3+5&&e.to.y>=b.y-5&&e.to.y<b.y+b.u*2+5);
 if(!b||e.to.y>(domain==='outer'?260:180))return e.drag?{selected:id,action:{type:'place',domain,id,pose:null}}:{selected:id};
 let x=Math.floor((e.to.x-b.x)/b.u),y=Math.floor((e.to.y-b.y)/b.u);
 if(e.drag&&old){const fromBoard=domain==='outer'?squareBoard:foodBoards.find(b=>b.id===old.box);x-=Math.floor((e.from.x-fromBoard.x)/fromBoard.u)-old.x;y-=Math.floor((e.from.y-fromBoard.y)/fromBoard.u)-old.y;}
 else {const first=rotated(items.find(i=>i.id===id).cells,old?.r??s.turns[id]??0)[0];x-=first[0];y-=first[1];}
 const pose={x,y,r:old?.r??s.turns[id]??0};if(domain==='food')pose.box=b.id;
 return {selected:id,action:{type:'place',domain,id,pose}};
}
export function controls(s,selected){
 const items=currentItems(s),item=items.find(i=>i.id===selected),domain=currentDomain(s);
 const tabs=[['space','早餐空间'],['food','打开食盒'],['hex','拼育苗架']].map(([view,label])=>({id:'view-'+view,label,action:{type:'view',view},disabled:s.view===view}));
 return [...tabs,{id:'rotate',label:item?`${item.kind==='friend'?'伙伴转身':'旋转物件'} ↻`:'选物件后旋转',action:{type:'rotate',id:selected},disabled:!item||s.view==='hex'},{id:'return',label:'移回准备区',action:{type:'place',domain,id:selected,pose:null},disabled:!item||!s[domain][selected]}];
}
export const solution=[
 {type:'place',domain:'food',id:'bread',pose:{box:'boxA',x:0,y:0,r:0}},
 {type:'place',domain:'food',id:'milk',pose:{box:'boxA',x:0,y:1,r:0}},
 {type:'place',domain:'food',id:'berry',pose:{box:'boxA',x:2,y:1,r:0}},
 {type:'place',domain:'food',id:'carrot',pose:{box:'boxB',x:0,y:0,r:0}},
 {type:'place',domain:'food',id:'pear',pose:{box:'boxB',x:2,y:0,r:1}},
 {type:'place',domain:'food',id:'egg',pose:{box:'boxB',x:1,y:0,r:0}},
 {type:'place',domain:'hex',id:'leaf',pose:{q:0,r:0}},
 {type:'place',domain:'hex',id:'stem',pose:{q:-1,r:0}},
 {type:'place',domain:'hex',id:'seed',pose:{q:0,r:-1}},
 {type:'place',domain:'outer',id:'boxA',pose:{x:2,y:0,r:0}},
 {type:'place',domain:'outer',id:'boxB',pose:{x:0,y:0,r:1}},
 {type:'place',domain:'outer',id:'stand',pose:{x:3,y:2,r:0}},
 {type:'place',domain:'outer',id:'friendA',pose:{x:0,y:2,r:3}},
 {type:'place',domain:'outer',id:'friendB',pose:{x:5,y:0,r:1}},
];
export const game={id:'breakfast',title:'伙伴的第一顿早餐',kicker:'收纳 × 伙伴装填 × 六边拼装',goal:'装好两盒食物、拼好育苗架，让它们和两位伙伴一起坐满早餐角。',height:550,
 instructions:['点选物件，金点所在的格子对准落点；也可直接拖动。选中后可旋转、移回准备区。','“打开食盒”安排六样物资，两个盒子都只有六格；物资不能拆开。','“拼育苗架”使用真正的六边拼片，方向固定，不能旋转或翻面。','回到早餐空间，食盒、架子和伙伴共用24格。随时可撤销，三处状态一起恢复。'],
 create,reduce,draw,pointer,controls,complete,solution,
 status:s=>`空间 ${Object.keys(s.outer).length}/5 · 物资 ${Object.keys(s.food).length}/6 · 育苗片 ${Object.keys(s.hex).length}/3`,
 hint:s=>s.view==='hex'?'先看三叶片：它需要一处向右、向右下展开的空位。剩下两片的朝向不同。':s.view==='food'?'三份长面包和弯曲的胡萝卜会留下不同的空缺。可以给它们分到不同食盒，再放两份和一份的物资。':'长条伙伴需要完整四格直线。食盒都是六格长方形；先想哪里能给长条留出连续空间。',
 describe:s=>({view:s.view,outerBoard:squareBoard,foodBoards,hexOrigin,foodCounts:{boxA:count(s,'boxA'),boxB:count(s,'boxB')}}),
};
