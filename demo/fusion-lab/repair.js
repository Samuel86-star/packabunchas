// Grab keeps the sampled colours and geometry: inventory is created by play.
export const BOARD={x:72,y:170,u:72,cols:3,rows:3};
export const INITIAL=['r','g','b','b','y','r','g','r','y'];
export const TARGET=['b','r','b','g','y','y','r','r','y'];
const INKS={r:'#b77966',g:'#929b75',b:'#81949c',y:'#cfac67'},MARK={r:'日',g:'叶',b:'水',y:'星'};
const TEMPLATE=[{id:'elbow',name:'折角取片器',type:'grab',cells:[[0,0],[1,0],[0,1]]},{id:'strip',name:'双格取片器',type:'grab',cells:[[0,0],[1,0]]},{id:'patch',name:'双星补料',type:'food',cells:[[0,0,'y'],[1,0,'y']]}];
export function create(){return {board:INITIAL.slice(),pieces:TEMPLATE.map(p=>({...p,cells:p.cells.map(c=>c.slice()),r:0})),spent:[],last:null};}
export function shape(piece){let cells=piece.cells.map(c=>c.slice());for(let i=0;i<piece.r;i++)cells=cells.map(([x,y,ink])=>[-y,x,ink]);const mx=Math.min(...cells.map(c=>c[0])),my=Math.min(...cells.map(c=>c[1]));return cells.map(([x,y,ink])=>[x-mx,y-my,ink]);}
export function complete(s){return !s.pieces.length&&TARGET.every((v,i)=>v===s.board[i]);}
export function reduce(s,a){const p=s.pieces.find(p=>p.id===a?.id),fail=message=>({state:s,message});if(!p)return fail('先选取片器或材料。已用物件可撤销取回。');
 if(a.type==='rotate')return {state:{...s,pieces:s.pieces.map(q=>q.id===p.id?{...q,r:(q.r+1)%4}:q)},message:'整体转90°，金点对应你点击的格子。'};
 if(a.type!=='place'||!Number.isInteger(a.x)||!Number.isInteger(a.y))return fail('请选择完整的落点。');
 const cells=shape(p).map(([x,y,ink])=>[x+a.x,y+a.y,ink]);if(cells.some(([x,y])=>x<0||y<0||x>=3||y>=3))return fail('整个模板或材料必须在嵌板内，不能裁切。');
 const board=s.board.slice(),pieces=s.pieces.filter(q=>q.id!==p.id);let taken=[],overwritten=0;
 if(p.type==='grab'){
  taken=cells.filter(([x,y])=>board[y*3+x]!=null).map(([x,y])=>[x-a.x,y-a.y,board[y*3+x]]);
  if(!taken.length)return fail('模板下没有材料；取片器不会消耗。');
  for(const [x,y]of cells)board[y*3+x]=null;
  const mx=Math.min(...taken.map(c=>c[0])),my=Math.min(...taken.map(c=>c[1]));taken=taken.map(([x,y,ink])=>[x-mx,y-my,ink]);
  pieces.push({id:'made-'+p.id,name:p.id==='elbow'?'折角取出的材料':'双格取出的材料',type:'food',cells:taken,r:0});
 }else for(const [x,y,ink]of cells){if(board[y*3+x]!=null)overwritten++;board[y*3+x]=ink;}
 return {state:{...s,board,pieces,spent:[...s.spent,p.id],last:{id:p.id,type:p.type,taken,overwritten}},message:p.type==='grab'?`取出${taken.length}格，生成一块新材料；空位留在嵌板上。`:`嵌回完成${overwritten?`，覆盖${overwritten}格旧纹样`:''}。材料的颜色来自你刚才的取材。`};
}
function text(c,t,x,y,size=13,color='#604730'){c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';const m=c.measureText(t);c.textBaseline='alphabetic';c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);}
function cell(c,ink,x,y,u,template=false){c.fillStyle=INKS[ink]??'#f0dfbe';c.strokeStyle=template?'#856245':'#ad916a';c.lineWidth=template?2:1;c.setLineDash(template?[3,3]:[]);c.beginPath();c.roundRect(x+2,y+2,u-4,u-4,6);c.fill();c.stroke();c.setLineDash([]);if(ink)text(c,MARK[ink],x+u/2,y+u/2,Math.min(18,u*.34));else if(template)text(c,'取',x+u/2,y+u/2,Math.min(12,u*.4));}
export function draw(c,s,{selected}){const hits=[];text(c,'把旧纹样取出来，做成下一块材料',180,28,16);text(c,'目标纹章',93,86,13);TARGET.forEach((v,i)=>cell(c,v,145+i%3*25,49+Math.floor(i/3)*25,25));text(c,'嵌板 · 点选物件后，点金点对应格',180,147,12);
 s.board.forEach((ink,i)=>{const x=BOARD.x+i%3*72,y=BOARD.y+Math.floor(i/3)*72;cell(c,ink,x,y,72);hits.push({id:'cell:'+i,x,y,w:72,h:72});});
 const p=s.pieces.find(p=>p.id===selected);text(c,p?(p.type==='grab'?'选中取片器：框内材料会移到工具台':'选中材料：落点会覆盖原有纹样'):'工具台 · 取出的材料也必须用完',180,412,13);
 s.pieces.forEach((p,i)=>{const x=22+i*108,y=440,u=24,cells=shape(p),w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1,ox=x+(100-w*u)/2,oy=y+10+(88-h*u)/2;c.fillStyle='#e8d0a7';c.strokeStyle=selected===p.id?'#744e35':'#b29268';c.lineWidth=selected===p.id?3:1;c.beginPath();c.roundRect(x,y,100,129,12);c.fill();c.stroke();cells.forEach(([a,b,ink])=>cell(c,ink,ox+a*u,oy+b*u,u,p.type==='grab'));const [a,b]=cells[0];c.fillStyle='#6d4a2c';c.beginPath();c.arc(ox+(a+.19)*u,oy+(b+.19)*u,3,0,7);c.fill();text(c,p.name,x+50,y+108,11);hits.push({id:p.id,x,y,w:100,h:129});});
 if(!s.pieces.length)text(c,complete(s)?'修复完成 · 旧材料获得了新的位置':'工具已用完，纹样仍不同；可以免费撤销',180,480,13);return hits;}
export function pointer(s,e){if(!e.drag&&s.pieces.some(p=>p.id===e.hit))return {selected:e.hit};const id=e.drag?e.hit:e.selected,p=s.pieces.find(p=>p.id===id);if(!p)return {selected:null};const anchor=shape(p)[0],x=Math.floor((e.to.x-BOARD.x)/BOARD.u)-anchor[0],y=Math.floor((e.to.y-BOARD.y)/BOARD.u)-anchor[1],action={type:'place',id,x,y};const legal=reduce(s,action).state!==s;return {selected:legal&&p.type==='grab'?'made-'+id:id,action};}
export const solution=[{type:'place',id:'elbow',x:0,y:0},{type:'rotate',id:'made-elbow'},{type:'place',id:'made-elbow',x:0,y:0},{type:'place',id:'strip',x:1,y:1},{type:'rotate',id:'made-strip'},{type:'place',id:'made-strip',x:0,y:1},{type:'place',id:'patch',x:1,y:1}];
export const game={id:'repair',title:'星际修复所',kicker:'取出成块 · 保留纹样 · 重新嵌入',goal:'用完两个取片器和所有材料，把旧嵌板修成目标纹章。取片器不是橡皮擦：取出的内容会成为新拼块。',height:600,create,reduce,complete,draw,pointer,solution,
 instructions:['点选模板或材料，再点板上的格子；小金点对应落点。也可拖动。','取片器整块取走其覆盖的非空材料，保留相对位置与颜色，生成可旋转的新拼块。','模板下的空格不会变成材料。取空或越界不消耗工具。','材料嵌入时覆盖旧颜色；所有取片器和材料都用完且图案吻合才完成。','每次取片、转向和嵌入均可免费撤销，生成的材料也一起恢复。'],
 controls:(s,id)=>[{id:'rotate',label:'整体转90° ↻',quick:false,disabled:!s.pieces.some(p=>p.id===id),action:{type:'rotate',id}}],status:s=>`工具台 ${s.pieces.length} 件 · 吻合 ${s.board.filter((v,i)=>v===TARGET[i]).length}/9 格`,hint:()=> '看看目标左上角的颜色顺序：能不能先取出带有这些颜色的一块，再转向嵌回？',finish:'旧嵌板修复了。下一块材料，是你亲手从旧纹样里取出来的。',describe:()=>({boardGeometry:BOARD,target:TARGET})};
