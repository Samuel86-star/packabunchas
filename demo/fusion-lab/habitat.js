import {FRIENDS} from '../levels.js';
import {makePainter} from '../competitor-lab/paint.js';
import {rotated} from './breakfast.js';

export const BOARD={x:45,y:90,u:54,w:5,h:6};
export const ENTRY=[2,5], WINDOWS=[0,1,3,4];
export const objects=[
 {...FRIENDS[0],id:'mint',kind:'friend'},
 {...FRIENDS[1],id:'coral',kind:'friend'},
 {id:'table',name:'旅途餐桌',cells:[[0,0],[1,0]],kind:'table',color:'#bc946d'},
 {id:'shelf',name:'星图书架',cells:[[0,0],[0,1],[0,2]],kind:'shelf',color:'#b5a181'},
 {id:'plant',name:'回声盆栽',cells:[[0,0]],kind:'plant',color:'#a4ab7d'},
];
const friends=objects.filter(o=>o.kind==='friend'), directions=[[0,-1],[1,0],[0,1],[-1,0]], key=p=>p.join(','), same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const cellsFor=(id,pose)=>rotated(objects.find(o=>o.id===id).cells,pose.r).map(([x,y])=>[x+pose.x,y+pose.y]);
function occupied(poses){return new Set(objects.flatMap(o=>poses[o.id]?cellsFor(o.id,poses[o.id]).map(key):[]));}
// Every empty walking cell belongs to the entrance's component. Empty space is
// useful circulation, never a fill target. Every resident must touch that route.
export function circulation(poses){
 const taken=occupied(poses),entry=key(ENTRY),seen=new Set(),todo=[];
 if(taken.has(entry))return {ok:false,reason:'入口被挡住了，请留出底部脚印格。',reachable:[]};
 seen.add(entry);todo.push(ENTRY);
 while(todo.length){const [x,y]=todo.pop();for(const [dx,dy] of directions){const p=[x+dx,y+dy],k=key(p);if(p[0]<0||p[1]<0||p[0]>=BOARD.w||p[1]>=BOARD.h||taken.has(k)||seen.has(k))continue;seen.add(k);todo.push(p);}}
 if(seen.size!==BOARD.w*BOARD.h-taken.size)return {ok:false,reason:'走道被隔断了：空地都要能从入口走到。',reachable:[...seen]};
 for(const f of friends)if(poses[f.id]&&!cellsFor(f.id,poses[f.id]).some(([x,y])=>directions.some(([dx,dy])=>seen.has(key([x+dx,y+dy])))))return {ok:false,reason:`${f.name}身边没有可达的走道。`,reachable:[...seen]};
 return {ok:true,reachable:[...seen]};
}
export function placementCheck(poses,id,pose){
 if(!objects.some(o=>o.id===id)||!pose||![pose.x,pose.y,pose.r].every(Number.isInteger)||pose.r<0||pose.r>3)return {ok:false,reason:'请选择完整物件和90°朝向。'};
 const rest={...poses};delete rest[id];const taken=occupied(rest),cells=cellsFor(id,pose);
 if(cells.some(([x,y])=>x<0||y<0||x>=BOARD.w||y>=BOARD.h))return {ok:false,reason:'完整轮廓要留在房间里，不能裁切。'};
 if(cells.some(p=>taken.has(key(p))))return {ok:false,reason:'这里已有伙伴或家具，不能重叠。'};
 return circulation({...poses,[id]:pose});
}
export const ready=s=>friends.every(f=>s.poses[f.id])&&objects.every(o=>!s.poses[o.id]||placementCheck(s.poses,o.id,s.poses[o.id]).ok)&&circulation(s.poses).ok;
export function behaviours(s){
 const table=new Set(s.poses.table?cellsFor('table',s.poses.table).map(key):[]);
 const list=friends.filter(f=>s.poses[f.id]).map(f=>{
  const p=s.poses[f.id],[dx,dy]=directions[p.r],cells=cellsFor(f.id,p);
  const window=p.r===0&&cells.some(([x,y])=>y===0&&WINDOWS.includes(x));
  const edge=cells.find(([x,y])=>table.has(key([x+dx,y+dy])));
  const kind=window?'stars':edge?'meal':'rest';
  const at=kind==='stars'?cells.find(([x,y])=>y===0&&WINDOWS.includes(x)):edge||cells[0];
  return {id:f.id,name:f.name,kind,facing:p.r,at:[...at],target:kind==='stars'?[at[0],-1]:kind==='meal'?[at[0]+dx,at[1]+dy]:[...at]};
 });
 const dining=list.filter(b=>b.kind==='meal').length;
 return list.map((b,i)=>({...b,together:b.kind==='meal'&&dining>1,action:b.kind==='stars'?['仰望窗外','追随星光','记下星座'][(s.frame+i)%3]:b.kind==='meal'?(dining>1?['举杯回应','分享旅途','尝一口热汤'][(s.frame+i)%3]:['捧起热汤','慢慢品尝','放下杯子'][(s.frame+i)%3]):['舒展身体','安静休憩','轻轻眨眼'][(s.frame+i)%3]}));
}
export function wish(s){const b=behaviours(s);return s.theme==='stars'?b.some(v=>v.kind==='stars'):b.filter(v=>v.kind==='meal').length===friends.length;}
export function create(){return {phase:'edit',theme:'stars',poses:{},turns:{},frame:0,works:[],lastSaved:null};}
const fail=(state,message)=>({state,message});
export function reduce(s,a){
 if(!a||typeof a!=='object')return fail(s,'先选择一件物品。');
 if(a.type==='step')return s.phase==='observe'?{state:{...s,frame:(s.frame+1)%300},message:'',history:false}:fail(s,'布置时伙伴会等你安排。');
 if(a.type==='edit')return s.phase==='observe'?{state:{...s,phase:'edit'},message:'回到布置，已保存作品仍在。',history:false}:fail(s,'正在布置。');
 if(a.type==='restore'){
  const work=s.works.find(w=>w.theme===a.theme);if(!work)return fail(s,'还没有这份作品。');
  return {state:{...s,theme:work.theme,poses:structuredClone(work.poses),turns:structuredClone(work.turns),phase:'edit',frame:0,lastSaved:work.theme},message:'已取回真实布局，可以继续布置。'};
 }
 if(s.phase!=='edit')return fail(s,'先返回布置，再移动伙伴或家具。');
 if(a.type==='theme')return ['stars','meal'].includes(a.theme)&&a.theme!==s.theme?{state:{...s,theme:a.theme},message:'主题只是愿望，布局与生活由你决定。'}:fail(s,'已经选择这个主题。');
 if(a.type==='observe'){
  if(!ready(s))return fail(s,'先安顿两位伙伴，并让入口走道保持畅通。家具可以留在准备区。');
  const work={theme:s.theme,poses:structuredClone(s.poses),turns:structuredClone(s.turns)};
  return {state:{...s,phase:'observe',frame:0,lastSaved:s.theme,works:[...s.works.filter(w=>w.theme!==s.theme),work]},message:wish(s)?'愿望实现了，伙伴正在使用你布置的空间。':'作品已保存。愿望还可尝试，伙伴也能自在休憩。'};
 }
 const item=objects.find(o=>o.id===a.id);if(!item)return fail(s,'先选中伙伴或家具。');
 if(a.type==='rotate'){
  const r=((s.poses[a.id]?.r??s.turns[a.id]??0)+1)%4;
  if(s.poses[a.id])return reduce(s,{type:'place',id:a.id,pose:{...s.poses[a.id],r}});
  return {state:{...s,turns:{...s.turns,[a.id]:r}},message:'旋转90°，完整轮廓和格子尺度保持不变。'};
 }
 if(a.type==='place'){
  if(a.pose===null){if(!s.poses[a.id])return fail(s,'它已经在准备区。');const poses={...s.poses};delete poses[a.id];const check=circulation(poses);if(!check.ok)return fail(s,check.reason);return {state:{...s,poses},message:'移回准备区，保存的作品保留。'};}
  const check=placementCheck(s.poses,a.id,a.pose);if(!check.ok)return fail(s,check.reason);
  if(same(s.poses[a.id],a.pose))return fail(s,'位置与朝向没有变化。');
  return {state:{...s,poses:{...s.poses,[a.id]:{...a.pose}},turns:{...s.turns,[a.id]:a.pose.r}},message:'已安顿。朝向、窗边与餐桌会改变伙伴的生活。'};
 }
 return fail(s,'这个动作不适用。');
}
export const complete=s=>s.phase==='observe'&&ready(s);
// Pack the preparation area without resizing or cloning any companion. Every
// rotation uses the same cell scale as the room; this is layout, not a thumbnail.
export function trayLayout(s){
 const remaining=objects.filter(o=>!s.poses[o.id]).sort((a,b)=>b.cells.length-a.cells.length),result={};
 function fit(i,taken){if(i===remaining.length)return true;const o=remaining[i],cells=rotated(o.cells,s.turns[o.id]??0);for(let row=0;row<4;row++)for(let col=0;col<6;col++){const at=cells.map(([x,y])=>[x+col,y+row]);if(at.some(([x,y])=>x>=6||y>=4||taken.has(key([x,y]))))continue;result[o.id]={x:18+col*54,y:466+row*54};if(fit(i+1,new Set([...taken,...at.map(key)])))return true;}delete result[o.id];return false;}
 fit(0,new Set());return result;
}
function label(c,t,x,y,size=13,color='#624a37'){c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);}
function panel(c,x,y,w,h,color,chosen=false){c.beginPath();c.roundRect(x,y,w,h,8);c.fillStyle=color;c.fill();c.strokeStyle=chosen?'#704b2c':'#ac8c63';c.lineWidth=chosen?3:1;c.stroke();}
const itemName=id=>objects.find(o=>o.id===id)?.name||'伙伴与家具 · 保持原本大小';
export function draw(c,s,{selected}={}){
 const hits=[],body=makePainter(c),{x,y,u,w,h}=BOARD,trays=trayLayout(s);
 label(c,s.phase==='edit'?'自由布置 · 留白也是生活':'伙伴共居 · 生活正在发生',180,21,17);
 label(c,s.theme==='stars'?'观星愿望：有伙伴朝上坐在窗边':'共餐愿望：两位伙伴都朝向相邻餐桌',180,45,12);
 for(const col of WINDOWS){panel(c,x+col*u+8,y-30,u-16,25,'#797d7d');label(c,'✦',x+(col+.5)*u,y-17,18,'#f6e3ac');}
 panel(c,x-7,y-7,w*u+14,h*u+14,'#bea17a');
 for(let row=0;row<h;row++)for(let col=0;col<w;col++){
  panel(c,x+col*u+1,y+row*u+1,u-2,u-2,'#f0dfbb');
  if(col===ENTRY[0]&&row===ENTRY[1])label(c,'入口',x+(col+.5)*u,y+(row+.5)*u,12);
  hits.push({id:`cell:${col}:${row}`,x:x+col*u,y:y+row*u,w:u,h:u});
 }
 function object(o,cells,ox,oy,chosen){
  if(o.kind==='friend')body(o,cells,ox,oy,u,{chosen});
  else {
   const width=Math.max(...cells.map(p=>p[0]))+1,height=Math.max(...cells.map(p=>p[1]))+1;
   panel(c,ox+3,oy+3,width*u-6,height*u-6,o.color,chosen);
   for(const [cx,cy]of cells){if(o.kind==='table')label(c,'◯',ox+(cx+.5)*u,oy+(cy+.5)*u,25,'#f8e6c2');if(o.kind==='shelf'){c.fillStyle='#e3cc9b';c.fillRect(ox+cx*u+9,oy+cy*u+14,u-18,4);c.fillRect(ox+cx*u+9,oy+cy*u+33,u-18,4);}if(o.kind==='plant'){label(c,'♧',ox+(cx+.5)*u,oy+(cy+.43)*u,35,'#59694d');}}
  }
  if(chosen){const [ax,ay]=cells[0];label(c,['↑','→','↓','←'][s.poses[o.id]?.r??s.turns[o.id]??0],ox+(ax+.5)*u,oy+(ay+.2)*u,14);}
  for(const [cx,cy]of cells)hits.push({id:o.id,x:ox+cx*u,y:oy+cy*u,w:u,h:u});
 }
 for(const o of objects)if(s.poses[o.id]){const p=s.poses[o.id];object(o,rotated(o.cells,p.r),x+p.x*u,y+p.y*u,s.phase==='edit'&&selected===o.id);}
 if(s.phase==='observe'){
  const b=behaviours(s);
  b.forEach((v,i)=>{
   const [tx,ty]=v.target;
   if(v.kind==='stars'){
    const cx=x+(tx+.5)*u;label(c,s.frame%2?'✧':'✦',cx,y-17,20,'#fff0c1');
    c.save();c.strokeStyle=s.frame%3===1?'#b19460':'#d5bb84';c.lineWidth=1.5;c.setLineDash([2,4]);c.beginPath();c.moveTo(cx,y+7);c.lineTo(cx,y-5);c.stroke();c.restore();
   }
   if(v.kind==='meal')label(c,s.frame%2?'♨':'◡',x+(tx+.5)*u+(i?9:-9),y+(ty+.5)*u,17,'#72503b');
  });
  panel(c,28,447,304,163,'#ead8b3');
  label(c,wish(s)?'愿望实现 · 仍可换一种生活':'可以自在生活 · 愿望留待下次试试',180,470,13);
  b.forEach((v,i)=>{label(c,`${v.name} · ${v.action}`,180,505+i*42,14);label(c,v.kind==='stars'?'因为：朝上，身体贴着舷窗':v.kind==='meal'?`因为：朝向相邻餐桌${v.together?'，伙伴也在席边':''}`:'因为：身边有可达走道，留在原处休息',180,524+i*42,10);});
  label(c,'伙伴按各自位置生活，不需要等候奖励。',180,640,12);
  label(c,'返回布置，可移桌、转身，再看生活改变。',180,667,12);
 }else{
  label(c,`准备区 · ${friends.filter(f=>s.poses[f.id]).length}/2位伙伴已安顿`,180,439,13);
  for(const o of objects){if(s.poses[o.id])continue;const at=trays[o.id];if(at)object(o,rotated(o.cells,s.turns[o.id]??0),at.x,at.y,selected===o.id);}
  label(c,itemName(selected),180,699,12);
 }
 return hits;
}
export function pointer(s,e){
 if(s.phase!=='edit')return {selected:null};
 const pick=objects.some(o=>o.id===e.hit)?e.hit:null;
 if(!e.drag&&pick)return {selected:pick};
 const id=e.drag?pick:e.selected;if(!objects.some(o=>o.id===id))return {selected:e.selected};
 const old=s.poses[id],r=old?.r??s.turns[id]??0;
 if(e.to.y>=440)return e.drag?{selected:id,action:{type:'place',id,pose:null}}:{selected:id};
 if(e.to.x<BOARD.x||e.to.x>=BOARD.x+BOARD.w*BOARD.u||e.to.y<BOARD.y||e.to.y>=BOARD.y+BOARD.h*BOARD.u)return {selected:id};
 let x=Math.floor((e.to.x-BOARD.x)/BOARD.u),y=Math.floor((e.to.y-BOARD.y)/BOARD.u);
 if(e.drag&&old){x-=Math.floor((e.from.x-BOARD.x)/BOARD.u)-old.x;y-=Math.floor((e.from.y-BOARD.y)/BOARD.u)-old.y;}
 else if(e.drag){const at=trayLayout(s)[id];x-=Math.floor((e.from.x-at.x)/BOARD.u);y-=Math.floor((e.from.y-at.y)/BOARD.u);}
 else {const first=rotated(objects.find(o=>o.id===id).cells,r)[0];x-=first[0];y-=first[1];}
 return {selected:id,action:{type:'place',id,pose:{x,y,r}}};
}
export function controls(s,selected){
 const editable=s.phase==='edit',item=objects.find(o=>o.id===selected);
 return [
  {id:'theme-stars',label:'观星主题',action:{type:'theme',theme:'stars'},disabled:!editable||s.theme==='stars'},
  {id:'theme-meal',label:'共餐主题',action:{type:'theme',theme:'meal'},disabled:!editable||s.theme==='meal'},
  ...(editable?[{id:'observe',label:'保存布置，开始生活',action:{type:'observe'},disabled:!ready(s)},{id:'rotate',label:'转身 / 旋转90°',action:{type:'rotate',id:selected},disabled:!item},{id:'return',label:'移回准备区',action:{type:'place',id:selected,pose:null},disabled:!s.poses[selected]}]:[{id:'edit',label:'返回布置',action:{type:'edit'}},{id:'step',label:'看看下一刻',action:{type:'step'}}]),
  ...s.works.map(w=>({id:`restore-${w.theme}`,label:`取回${w.theme==='stars'?'观星':'共餐'}作品`,action:{type:'restore',theme:w.theme}})),
 ].map(v=>({...v,quick:false}));
}
const place=(id,x,y,r=0)=>({type:'place',id,pose:{x,y,r}});
export const solutions={
 stars:[place('mint',0,0),place('coral',1,0),place('table',3,3,1),place('shelf',4,2),place('plant',0,4),{type:'observe'}],
 meal:[{type:'theme',theme:'meal'},place('table',1,0),place('mint',1,1),place('coral',0,0,1),place('shelf',4,2),place('plant',4,5),{type:'observe'}],
};
export const game={id:'habitat',title:'伙伴共居所',kicker:'自由布置 × 空间生活',goal:'安顿两位伙伴，留出入口走道；观察窗边、朝向和餐桌带来的生活。',height:720,animate:true,create,reduce,complete,draw,pointer,controls,solutions,solution:solutions.stars,resetText:'重新布置（保留作品）',resetConfirm:'回到最近保存的布局，已保存的观星与共餐作品都会保留。',reset(s){const work=s.works.find(w=>w.theme===s.lastSaved);return work?{...create(),works:structuredClone(s.works),lastSaved:work.theme,theme:work.theme,poses:structuredClone(work.poses),turns:structuredClone(work.turns)}:{...create(),works:structuredClone(s.works)};},instructions:['点选伙伴或家具，再点空格；也可拖动。伙伴完整轮廓与54像素格子保持不变。','向上贴窗会观星；身体朝向相邻餐桌会用餐；其余位置会休憩。旋转可改变朝向。','安顿两位伙伴并留通所有空走道即可生活，家具可不放，房间不用填满。','观星与共餐是可尝试的愿望，不是全部偏好必须满足。保存后自主生活，随时回来编辑。'],status(s){return `${s.phase==='observe'?'生活中':'布置中'} · 伙伴${friends.filter(f=>s.poses[f.id]).length}/2 · 已存${s.works.length}份作品`;},hint(){return '小箭头是朝向。让伙伴身体朝上的边贴着舷窗，或让朝向的一侧紧挨餐桌；底部入口与所有空走道要连通。';},finish:'这是你布置的家；伙伴可以继续生活，也可以随时回来换一种安排。',describe(s){return {board:BOARD,entry:ENTRY,windows:WINDOWS,poses:s.poses,circulation:circulation(s.poses),behaviours:behaviours(s),themeWish:wish(s),phase:s.phase,savedThemes:s.works.map(w=>w.theme)};}};
