export const DIRS=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
const key=([q,r])=>`${q},${r}`;
export const BOARD=[];for(let r=-2;r<=2;r++)for(let q=Math.max(-2,-2-r);q<=Math.min(2,2-r);q++)BOARD.push([q,r]);
export const SOURCE=[-2,0],PLANTS=[[2,-2],[-2,2]],LAYOUT={x:180,y:235,u:31};
const COLORS=['#c7ac7c','#bd997b','#9fa68a','#b5a089','#c9b790'];
export const PIECES=[
 {id:'a',name:'晨露板',ports:[[],[2,0],[3]]},
 {id:'b',name:'溪流板',ports:[[],[1,5],[],[]]},
 {id:'c',name:'泉眼板',ports:[[3,0],[3,0],[3,4,1],[],[]]},
 {id:'d',name:'支流板',ports:[[],[],[4,2],[]]},
 {id:'e',name:'晚露板',ports:[[0],[3,5],[]]}
].map((p,i)=>({...p,color:COLORS[i],cells:p.ports.map((_,q)=>[q,0])}));
const mask=new Set(BOARD.map(key));
export const point=(q,r)=>({x:LAYOUT.x+Math.sqrt(3)*LAYOUT.u*(q+r/2),y:LAYOUT.y+1.5*LAYOUT.u*r});
function nearest(p){return BOARD.map(([q,r])=>({q,r,...point(q,r)})).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];}
export function cells(s,id){const p=PIECES.find(p=>p.id===id),at=s.poses[id];return at?p.cells.map(([q,r])=>[q+at.q,r+at.r]):[];}
export function valid(s,id,at){if(!at||![at.q,at.r].every(Number.isInteger))return false;const p=PIECES.find(p=>p.id===id);if(!p)return false;const taken=new Set(PIECES.filter(p=>p.id!==id).flatMap(p=>cells(s,p.id)).map(key));return p.cells.every(([q,r])=>mask.has(key([q+at.q,r+at.r]))&&!taken.has(key([q+at.q,r+at.r])));}
export const packed=s=>PIECES.every(p=>s.poses[p.id]&&valid(s,p.id,s.poses[p.id]));
export function network(s){const nodes=new Map();for(const p of PIECES)if(s.poses[p.id])p.cells.forEach(([q,r],i)=>{const at=[q+s.poses[p.id].q,r+s.poses[p.id].r];nodes.set(key(at),{at,ports:p.ports[i]});});
 const reached=[],edges=[],stops=[],seen=new Set(),queue=[];const start=nodes.get(key(SOURCE));if(start?.ports.includes(3)){queue.push({at:SOURCE,depth:0});seen.add(key(SOURCE));}
 for(let i=0;i<queue.length;i++){const {at,depth}=queue[i],node=nodes.get(key(at));reached.push({at,depth});for(const d of node.ports){const delta=DIRS[d],to=[at[0]+delta[0],at[1]+delta[1]],next=nodes.get(key(to));if(key(at)===key(SOURCE)&&d===3)continue;if(next?.ports.includes((d+3)%6)){edges.push({from:at,to});if(!seen.has(key(to))){seen.add(key(to));queue.push({at:to,depth:depth+1});}}else stops.push({at,dir:d,to,reason:next?'相邻板没有对接端口':'端口外没有水路'});}}
 return {reached,edges,stops,plants:PLANTS.map(p=>seen.has(key(p))),source:!!start?.ports.includes(3),depth:Math.max(0,...reached.map(v=>v.depth))};}
export const create=()=>({poses:{},report:null,step:0});
export function reduce(s,a){const fail=message=>({state:s,message});if(a?.type==='test'){const report=network(s);return {state:{...s,report,step:report.depth},message:report.plants.every(Boolean)?(packed(s)?'两处苗床都得到水，完整生态板已铺好。':'水路已接通，仍需铺完所有生态板。'):`水到达${report.plants.filter(Boolean).length}/2处苗床；看水停在哪个断口。`};}
 if(a?.type==='trace'&&s.report){const step=Math.max(0,Math.min(s.report.depth,s.step+a.delta));return step===s.step?fail('已经到这段水路的尽头。'):{state:{...s,step},history:false,message:'逐段观察真实连通水路。'};}
 if(a?.type!=='place'||!PIECES.some(p=>p.id===a.id))return fail('生态板方向固定，只能平移，不能转向或翻面。');
 if(a.at===null){if(!s.poses[a.id])return fail('这块板已在备料区。');const poses={...s.poses};delete poses[a.id];return {state:{...s,poses,report:null,step:0},message:'板已取回，水路需要重新检验。'};}
 if(!valid(s,a.id,a.at))return fail('整块板需要落在底座内，不得与其他板重叠。');if(JSON.stringify(s.poses[a.id])===JSON.stringify(a.at))return fail('位置没有变化。');return {state:{...s,poses:{...s.poses,[a.id]:{...a.at}},report:null,step:0},message:'已放下。端口要两两接上，填满也可能不通水。'};}
export const complete=s=>packed(s)&&!!s.report?.plants.every(Boolean);
const label=(c,t,x,y,size=13,color='#594632')=>{c.font=`${size}px Journal,serif`;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;const m=c.measureText(t);c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);};
function hex(c,x,y,u,fill,stroke='#a58a65',lw=1){c.beginPath();for(let i=0;i<6;i++){const a=(i*60-30)*Math.PI/180,xx=x+u*Math.cos(a),yy=y+u*Math.sin(a);i?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
function pipes(c,p,x,y,u,wet=false){c.lineWidth=wet?5:3;c.lineCap='round';c.strokeStyle=wet?'#668a89':'#7e6950';for(const d of p){const [dq,dr]=DIRS[d],dx=Math.sqrt(3)*(dq+dr/2)/2,dy=1.5*dr/2;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*u,y+dy*u);c.stroke();}if(p.length){c.beginPath();c.arc(x,y,wet?4:3,0,Math.PI*2);c.fillStyle=c.strokeStyle;c.fill();}}
export function draw(c,s,{selected}={}){const hits=[];label(c,'六向生态连网 · 拼满，还要接通',180,24,17);label(c,'固定朝向 · 银灰端口要相向接合',180,51,12);label(c,'上：苗床甲                 下：苗床乙',180,80,12);
 const wet=new Set((s.report?.reached||[]).filter(v=>v.depth<=s.step).map(v=>key(v.at)));
 for(const [q,r]of BOARD){const p=point(q,r);hex(c,p.x,p.y,LAYOUT.u-1,'#e8d7b6');hits.push({id:`cell:${q}:${r}`,x:p.x-27,y:p.y-27,w:54,h:54,contains:(x,y)=>nearest({x,y}).q===q&&nearest({x,y}).r===r&&Math.hypot(x-p.x,y-p.y)<31});}
 for(const piece of PIECES)if(s.poses[piece.id])cells(s,piece.id).forEach(([q,r],i)=>{const p=point(q,r);hex(c,p.x,p.y,LAYOUT.u-2,piece.color,selected===piece.id?'#664528':'#927755',selected===piece.id?3:1);pipes(c,piece.ports[i],p.x,p.y,LAYOUT.u,wet.has(key([q,r])));hits.push({id:piece.id,x:p.x-27,y:p.y-27,w:54,h:54,contains:(x,y)=>nearest({x,y}).q===q&&nearest({x,y}).r===r&&Math.hypot(x-p.x,y-p.y)<31});});
 const sp=point(...SOURCE);label(c,'水',sp.x-40,sp.y,15);for(let i=0;i<PLANTS.length;i++){const p=point(...PLANTS[i]);label(c,(wet.has(key(PLANTS[i]))?'✿':'♧')+(i?'乙':'甲'),p.x,p.y+(i?43:-42),14,wet.has(key(PLANTS[i]))?'#5c7650':'#795f47');}
 if(s.report)for(const stop of s.report.stops){const p=point(...stop.at),[q,r]=DIRS[stop.dir];label(c,'×',p.x+Math.sqrt(3)*LAYOUT.u*(q+r/2)/2,p.y+1.5*LAYOUT.u*r/2,15,'#a15b46');}
 label(c,s.report?`试通水：${s.report.plants.filter(Boolean).length}/2 苗床 · 第${s.step}段`:'可以边摆边试水；没有时间与材料损失。',180,391,13);label(c,'试水后蓝灰色表示水已到达；×表示断口。',180,416,11);
 PIECES.forEach((p,i)=>{const y=442+i*62;c.beginPath();c.roundRect(22,y,316,56,9);c.fillStyle=selected===p.id?'#d6bb91':'#e8d2ab';c.fill();c.strokeStyle='#ac8b5d';c.stroke();label(c,p.name,67,y+19,12);label(c,s.poses[p.id]?'已放入':'点选 / 拖入',67,y+38,10);p.ports.forEach((ports,j)=>{const xx=136+j*29;hex(c,xx,y+28,16,p.color);pipes(c,ports,xx,y+28,16);});hits.push({id:p.id,x:22,y,w:316,h:56});});
 label(c,'点选后点底座首格；已放的板可先取回。',180,773,12);return hits;}
export function pointer(s,e){if(!e.drag&&PIECES.some(p=>p.id===e.hit))return {selected:e.hit};const id=PIECES.some(p=>p.id===e.hit)?e.hit:e.selected;if(!PIECES.some(p=>p.id===id))return {selected:null};if(e.to.y>438)return e.drag&&s.poses[id]?{selected:id,action:{type:'place',id,at:null}}:{selected:id};const n=nearest(e.to);if(Math.hypot(n.x-e.to.x,n.y-e.to.y)>31)return {selected:id};let at={q:n.q,r:n.r};if(e.drag&&s.poses[id]&&e.from.y<438){const old=nearest(e.from);at={q:s.poses[id].q+n.q-old.q,r:s.poses[id].r+n.r-old.r};}return {selected:id,action:{type:'place',id,at}};}
export const solution=[['a',0,-2],['b',-1,-1],['c',-2,0],['d',-2,1],['e',-2,2]].map(([id,q,r])=>({type:'place',id,at:{q,r}})).concat({type:'test'});
export const counterexample=solution.map(a=>a.id==='a'?{...a,at:{q:-2,r:2}}:a.id==='e'?{...a,at:{q:0,r:-2}}:a);
export const game={id:'hexnet',title:'六向生态连网',kicker:'固定方向六边板 × 真正通水',goal:'铺完五块生态板，把泉水接到两处苗床。填满不等于接通。',height:800,create,reduce,complete,draw,pointer,solution,instructions:['点选或拖动生态板，将板的最左格对到目标格；板不能旋转或翻面。','同一条边两侧都有端口才连通；隔格或只碰角不通水。','点击试通水，查看水到哪里停下；五块全部铺好、两处苗床都通水才完成。'],controls(s,selected){return [{id:'test',label:'试通水',action:{type:'test'}},{id:'return',label:'取回选中板',action:{type:'place',id:selected,at:null},disabled:!s.poses[selected]},{id:'trace-back',label:'← 看上一段',action:{type:'trace',delta:-1},disabled:!s.report||s.step<=0},{id:'trace-next',label:'看下一段 →',action:{type:'trace',delta:1},disabled:!s.report||s.step>=s.report.depth}].map(v=>({...v,quick:false}));},status(s){return `已铺${Object.keys(s.poses).length}/5块 · ${s.report?`苗床通水${s.report.plants.filter(Boolean).length}/2`:'水路待检验'}`;},hint(){return '先找到泉眼板的分流处，再沿两条支路逐边对照；上下两块同长的板，水路并不相同。';},finish:'水真的沿你连接的路径到达了两处苗床。',describe(s){return {board:BOARD,source:SOURCE,plants:PLANTS,packed:packed(s),network:network(s)};}};
