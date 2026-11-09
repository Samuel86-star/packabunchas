// Piece Out adaptation: permissions and endpoint-only transforms; pivots and this puzzle are authored here.
export const BOARD={x:45,y:110,u:54,cols:5,rows:6};
export const GOAL=[[3,2],[4,2]];
export const DEFINITIONS=[
 {id:'target',name:'信标模块',permission:'horizontal',mark:'↔',ink:'#c99769',x:0,y:2,cells:[[0,0],[1,0]],rule:'只许左右滑动，不能抬起'},
 {id:'shutter',name:'竖轨闸门',permission:'vertical',mark:'↕',ink:'#a5a083',x:3,y:3,cells:[[0,0],[0,1]],rule:'只许上下滑动，沿途都要空'},
 {id:'rotor',name:'相位曲柄',permission:'rotate',mark:'↶',ink:'#bd977c',x:2,y:3,cells:[[0,0],[0,-1]],rule:'绕金点逆时针90°，只验终点'},
 {id:'mirror',name:'折光镜片',permission:'mirror',mark:'⇋',ink:'#b5a1ab',x:2,y:3,cells:[[-1,0],[-1,1],[-2,1]],rule:'沿虚线左右镜像，只验终点'}
];
const definition=id=>DEFINITIONS.find(p=>p.id===id);
export function create(){return {pieces:DEFINITIONS.map(({id,x,y})=>({id,x,y,r:0,flip:false})),last:null};}
export function cells(p){
 const d=definition(p.id);if(!d)return [];
 return d.cells.map(([a,b])=>{let x=p.flip?-a:a,y=b;for(let i=0;i<p.r;i++)[x,y]=[y,-x];return [x+p.x,y+p.y];});
}
function endpoint(s,p){
 const target=cells(p),occupied=new Set(s.pieces.filter(q=>q.id!==p.id).flatMap(cells).map(c=>c.join(',')));
 if(target.some(([x,y])=>x<0||y<0||x>=BOARD.cols||y>=BOARD.rows))return '变换终点越界，整个部件都要留在板内。';
 if(target.some(c=>occupied.has(c.join(','))))return '变换终点被占，先给完整落点让路。';
 return '';
}
export function transformPreview(s,id){
 const p=s.pieces.find(p=>p.id===id),d=definition(id);
 if(!p||!['rotate','mirror'].includes(d.permission))return null;
 const action=d.permission==='rotate'?{type:'rotate',id,direction:-1}:{type:'mirror',id};
 const next=d.permission==='rotate'?{...p,r:(p.r+1)%4}:{...p,flip:!p.flip};
 const reason=endpoint(s,next);return {action,before:cells(p),after:cells(next),legal:!reason,reason};
}
export function reduce(s,a){
 const fail=message=>({state:s,message}),p=s.pieces.find(p=>p.id===a?.id),d=definition(a?.id);
 if(!p||!d)return fail('先点选板上的部件，动作许可印在它身上。');
 let next;
 if(a.type==='slide'){
  if(!Number.isInteger(a.dx)||!Number.isInteger(a.dy)||(a.dx===0&&a.dy===0))return fail('滑动必须沿轨道至少一整格。');
  if((d.permission==='horizontal'&&a.dy!==0)||(d.permission==='vertical'&&a.dx!==0)||!['horizontal','vertical'].includes(d.permission))return fail('这个部件不允许这样移动；请看身上的许可。');
  const n=Math.abs(a.dx||a.dy),dx=Math.sign(a.dx),dy=Math.sign(a.dy);
  // Every intermediate grid position is checked, so a distant free endpoint cannot bypass a blocker.
  if(n>Math.max(BOARD.cols,BOARD.rows))return fail('滑动路径越界。');
  for(let i=1;i<=n;i++)if(endpoint(s,{...p,x:p.x+dx*i,y:p.y+dy*i}))return fail('滑动路径被挡或越界，不能抬过其他部件。');
  next={...p,x:p.x+a.dx,y:p.y+a.dy};
 }else if(a.type==='rotate'){
  if(d.permission!=='rotate'||a.direction!==-1)return fail('只有曲柄可绕金点逆时针90°。');
  next={...p,r:(p.r+1)%4};
 }else if(a.type==='mirror'){
  if(d.permission!=='mirror')return fail('只有折光镜片能沿虚线左右镜像。');
  next={...p,flip:!p.flip};
 }else return fail('部件不能抬起或自由摆放，请按可见许可操作。');
 const reason=endpoint(s,next);if(reason)return fail(reason);
 const state={...s,pieces:s.pieces.map(q=>q.id===p.id?next:q),last:{id:p.id,type:a.type,before:cells(p),after:cells(next)}};
 return {state,message:a.type==='slide'?'沿轨道滑到新位置。每一格路径都已检查。':a.type==='rotate'?'曲柄相位逆转90°：途中可穿过物件，完整终点必须空。':'镜片沿虚线翻到另一侧：途中可穿过物件，完整终点必须空。'};
}
export function complete(s){const target=s.pieces.find(p=>p.id==='target');return !!target&&cells(target).every(c=>GOAL.some(g=>g[0]===c[0]&&g[1]===c[1]));}
function text(c,t,x,y,size=13,color='#604730'){
 c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='alphabetic';const m=c.measureText(t);c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
}
function outline(c,points,{fill,stroke='#846449',width=1,dash=[],alpha=1}={}){
 const {x,y,u}=BOARD,keys=new Set(points.map(p=>p.join(',')));
 c.save();c.globalAlpha=alpha;c.fillStyle=fill??'#eeddbb';c.strokeStyle=stroke;c.lineWidth=width;c.setLineDash(dash);
 if(fill)for(const [a,b]of points)c.fillRect(x+a*u+2,y+b*u+2,u-4,u-4);
 for(const [a,b]of points){
  const left=x+a*u+2,top=y+b*u+2,right=left+u-4,bottom=top+u-4;
  c.beginPath();if(!keys.has(`${a},${b-1}`)){c.moveTo(left,top);c.lineTo(right,top);}if(!keys.has(`${a+1},${b}`)){c.moveTo(right,top);c.lineTo(right,bottom);}if(!keys.has(`${a},${b+1}`)){c.moveTo(right,bottom);c.lineTo(left,bottom);}if(!keys.has(`${a-1},${b}`)){c.moveTo(left,bottom);c.lineTo(left,top);}c.stroke();
  // Join adjacent squares without the hard internal seams of a checkerboard.
  if(fill&&keys.has(`${a+1},${b}`))c.fillRect(right,top,4,u-4);
  if(fill&&keys.has(`${a},${b+1}`))c.fillRect(left,bottom,u-4,4);
 }
 c.restore();
}
const centre=([x,y])=>({x:BOARD.x+(x+.5)*BOARD.u,y:BOARD.y+(y+.5)*BOARD.u});
export function draw(c,s,{selected}={}){
 const hits=[],{x,y,u,cols,rows}=BOARD,p=s.pieces.find(p=>p.id===selected),d=definition(selected),preview=p?transformPreview(s,p.id):null;
 text(c,'相位通行 · 把信标送回接收轮廓',180,25,16);
 text(c,'↔ 横滑    ↕ 竖滑    ↶ 逆转    ⇋ 镜像',180,54,13);
 text(c,'滑动验全程；变换可穿过，只验终点',180,79,12);
 c.fillStyle='#dfc59d';c.strokeStyle='#967451';c.lineWidth=2;c.beginPath();c.roundRect(x-10,y-10,cols*u+20,rows*u+20,15);c.fill();c.stroke();
 c.save();c.strokeStyle='#ad936e';c.lineWidth=.7;
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){c.fillStyle=(row+col)%2?'#ecdbb9':'#e8d5af';c.fillRect(x+col*u,y+row*u,u,u);c.strokeRect(x+col*u,y+row*u,u,u);}c.restore();
 outline(c,GOAL,{fill:'#f7ead1',stroke:'#8d6942',width:2,dash:[5,3]});
 text(c,'接收',x+3.5*u,y+2.5*u,13,'#896545');text(c,'轮廓',x+4.5*u,y+2.5*u,13,'#896545');
 if(s.last)outline(c,s.last.before,{stroke:'#947451',dash:[2,4],alpha:.7});
 for(const piece of s.pieces){
  const def=definition(piece.id),points=cells(piece);outline(c,points,{fill:def.ink,stroke:selected===piece.id?'#65452e':'#91714f',width:selected===piece.id?3:1.5});
  const label=centre(piece.id==='rotor'?points.at(-1):points[0]);text(c,def.mark,label.x,label.y,25,'#493d2e');
  for(const [col,row]of points){const bx=x+col*u,by=y+row*u;hits.push({id:piece.id,x:bx,y:by,w:u,h:u,cell:[col,row]});}
 }
 if(preview){
  outline(c,preview.after,{stroke:preview.legal?'#78633e':'#a6654e',width:2,dash:[6,4],alpha:.9});
  const tag=centre(preview.after.at(-1));text(c,preview.legal?'落点空':'落点被占',tag.x,tag.y+15,10,preview.legal?'#655033':'#7f4234');
 }
 if(selected==='mirror'){
  const axis=centre([2,3]).x;c.save();c.strokeStyle='#76533b';c.lineWidth=2;c.setLineDash([3,5]);c.beginPath();c.moveTo(axis,y+2.8*u);c.lineTo(axis,y+5.2*u);c.stroke();c.restore();
  text(c,'镜轴',axis,y+5.5*u,11);
 }
 const pin=centre([2,3]);c.fillStyle='#c7a360';c.strokeStyle='#705337';c.lineWidth=1.5;c.beginPath();c.arc(pin.x,pin.y,7,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#755539';c.beginPath();c.arc(pin.x,pin.y,2,0,Math.PI*2);c.fill();
 c.fillStyle='#e5cfaa';c.strokeStyle='#ac8b63';c.lineWidth=1;c.beginPath();c.roundRect(33,459,294,121,12);c.fill();c.stroke();
 text(c,d?`${d.name}  ${d.mark}`:'点选一个部件，观察它的许可',180,478,15);
 text(c,d?d.rule:'金点是曲柄固定转轴；目标轮廓不移动',180,503,12);
 text(c,preview?`虚线是下次变换终点 · ${preview.legal?'完整落点已空':'落点仍被占'}`:d&&['horizontal','vertical'].includes(d.permission)?'可沿许可方向拖动，或用下方一格按钮':'先看完整落点，再考虑谁能让路',180,531,12);
 text(c,'细点线留着上次原位 · 撤销恢复完整状态',180,556,11);
 return hits;
}
export function pointer(s,e){
 if(!e.drag)return {selected:s.pieces.some(p=>p.id===e.hit)?e.hit:null};
 const p=s.pieces.find(p=>p.id===e.hit);if(!p)return {selected:null};
 return {selected:p.id,action:{type:'slide',id:p.id,dx:Math.round((e.to.x-e.from.x)/BOARD.u),dy:Math.round((e.to.y-e.from.y)/BOARD.u)}};
}
export function controls(s,id){
 const p=s.pieces.find(p=>p.id===id),d=definition(id);if(!p)return [];
 const actions=d.permission==='horizontal'?[['left','← 左移一格',-1,0],['right','右移一格 →',1,0]]:d.permission==='vertical'?[['up','↑ 上移一格',0,-1],['down','下移一格 ↓',0,1]]:null;
 if(actions)return actions.map(([key,label,dx,dy])=>({id:key,label,quick:false,action:{type:'slide',id,dx,dy},disabled:reduce(s,{type:'slide',id,dx,dy}).state===s}));
 const preview=transformPreview(s,id);return [{id:d.permission,label:d.permission==='rotate'?'绕金点逆时针90° ↶':'沿虚线左右镜像 ⇋',quick:false,action:preview.action,disabled:!preview.legal}];
}
export const solution=[{type:'slide',id:'shutter',dx:0,dy:-3},{type:'mirror',id:'mirror'},{type:'rotate',id:'rotor',direction:-1},{type:'slide',id:'target',dx:3,dy:0}];
export const game={
 id:'phase',title:'相位通行',kicker:'每块各有许可 · 腾出终点 · 相位开路',height:600,create,reduce,complete,draw,pointer,controls,solution,
 goal:'把横向信标模块送到右侧虚线轮廓。机械部件各有动作许可：它们要为彼此腾出完整落点，目标才能沿轨道通过。',
 instructions:['点选部件看许可；滑块可以沿箭头拖动，也可使用下方一格按钮。','↔ 仅横滑，↕ 仅竖滑；滑动每一格都要空，不能抬起越过。','↶ 曲柄只能绕金点逆时针90°；⇋ 镜片只沿垂直虚线左右翻面。','相位旋转和镜像途中可经过其他物件，完整终点不可重叠、不可越界。','选中变换部件会显示下次终点幽影；免费撤销可恢复此前全部部件。'],
 status:s=>complete(s)?'信标归位，通行路线由你亲手打开。':'信标尚未归位 · 无计时 · 每次尝试均可撤销',
 hint:s=>{const m=transformPreview(s,'mirror'),r=transformPreview(s,'rotor');return !m.legal&&!r.legal?'曲柄终点与镜片终点各被谁占着？找找能沿轨道先让路的部件。':!r.legal?'镜片的另一侧落点已经有空间了吗？曲柄需要它让出哪一格？':'信标的轨道与接收轮廓之间，还有谁挡着完整路径？';},
 finish:'信标送回接收轮廓。你没有搬走任何部件，而是让它们依次成为彼此的通路。',
 describe:s=>({boardGeometry:BOARD,target:GOAL,permissions:DEFINITIONS.map(({id,name,permission,rule})=>({id,name,permission,rule})),pivot:centre([2,3]),mirrorAxisX:centre([2,3]).x,transforms:['rotor','mirror'].map(id=>({id,...transformPreview(s,id)}))})
};
