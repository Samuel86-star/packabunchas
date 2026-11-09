// inbento-inspired finite, single-use materials with real overwrite semantics.
export const BOARD={x:87,y:163,u:62,cols:3,rows:3};
export const TARGET=['g','g','g','b','y','y','b','b','b'];
export const MATERIALS=[
 {id:'green',name:'苔绿膜',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],ink:'g'},
 {id:'blue',name:'雾蓝膜',cells:[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],ink:'b'},
 {id:'gold',name:'麦金膜',cells:[[0,0],[0,1]],ink:'y'},
];
const COLORS={g:'#929b75',b:'#81949c',y:'#d1af6d',empty:'#f4e7ca'},MARK={g:'叶',b:'水',y:'星'};
export function shape(id,r=0){const m=MATERIALS.find(m=>m.id===id);if(!m)return [];let cells=m.cells.map(c=>c.slice());for(let i=0;i<r;i++)cells=cells.map(([x,y])=>[-y,x]);const mx=Math.min(...cells.map(c=>c[0])),my=Math.min(...cells.map(c=>c[1]));return cells.map(([x,y])=>[x-mx,y-my]);}
export function create(){return {board:Array(9).fill(null),used:[],turns:{},last:null};}
export function complete(s){return s.used.length===MATERIALS.length&&TARGET.every((c,i)=>s.board[i]===c);}
export function reduce(s,a){const fail=message=>({state:s,message});const m=MATERIALS.find(m=>m.id===a?.id);if(!m||s.used.includes(m.id))return fail('这片材料已经用过；撤销可以取回。');
 if(a.type==='rotate')return {state:{...s,turns:{...s.turns,[m.id]:((s.turns[m.id]??0)+1)%4}},message:'整片转90°；金点对准落点。'};
 if(a.type!=='place'||![a.x,a.y,a.r].every(Number.isInteger)||a.r<0||a.r>3)return fail('请选择材料和落点。');
 const cells=shape(m.id,a.r).map(([x,y])=>[x+a.x,y+a.y]);if(cells.some(([x,y])=>x<0||x>=3||y<0||y>=3))return fail('整片材料必须在合成板内，不能切开。');
 const board=s.board.slice();let overwritten=0;for(const [x,y]of cells){if(board[y*3+x]!==null)overwritten++;board[y*3+x]=m.ink;}
 return {state:{...s,board,used:[...s.used,m.id],last:{id:m.id,cells,overwritten}},message:overwritten?`覆盖了${overwritten}格旧颜色；被覆盖的材料仍算已使用。`:'材料已铺好；之后仍可被其他材料覆盖。'};
}
function text(c,t,x,y,size=13,color='#604730'){c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);}
function cell(c,color,x,y,u,label=true){c.fillStyle=COLORS[color]??COLORS.empty;c.beginPath();c.roundRect(x+1,y+1,u-2,u-2,5);c.fill();c.strokeStyle='#ab916a';c.lineWidth=1;c.stroke();if(label&&color)text(c,MARK[color],x+u/2,y+u/2,Math.min(17,u*.35));}
export function draw(c,s,{selected}){const hits=[];text(c,'用完三片材料，显影出目标纹章',180,25,16);text(c,'目标',93,76,13);TARGET.forEach((ink,i)=>cell(c,ink,136+i%3*24,44+Math.floor(i/3)*24,24,false));text(c,'后放覆盖先放 · 形状不可拆',180,136,13);
 s.board.forEach((ink,i)=>{const x=BOARD.x+i%3*62,y=BOARD.y+Math.floor(i/3)*62;cell(c,ink,x,y,62);hits.push({id:'cell:'+i,x,y,w:62,h:62});});
 text(c,s.used.length===3&&!complete(s)?'材料用完了，纹章还未吻合；可撤销重排':'材料台 · 每片使用一次',180,382,13);
 MATERIALS.forEach((m,i)=>{const x=22+i*108,y=408,used=s.used.includes(m.id),cells=shape(m.id,s.turns[m.id]??0),w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1,u=23;c.fillStyle='#e4cda5';c.strokeStyle=selected===m.id?'#78502e':'#b29268';c.lineWidth=selected===m.id?3:1;c.beginPath();c.roundRect(x,y,100,123,10);c.fill();c.stroke();if(used)text(c,'已使用',x+50,y+44,14);else{cells.forEach(([a,b])=>cell(c,m.ink,x+(100-w*u)/2+a*u,y+10+(72-h*u)/2+b*u,u,false));const [a,b]=cells[0];c.fillStyle='#fff2b4';c.beginPath();c.arc(x+(100-w*u)/2+(a+.2)*u,y+10+(72-h*u)/2+(b+.2)*u,3,0,7);c.fill();hits.push({id:m.id,x,y,w:100,h:123});}text(c,m.name,x+50,y+100,13);});
 text(c,complete(s)?'纹章显影完成 · 这次配方留在旅途中':'颜色可覆盖，材料不会凭空退回',180,559,13);return hits;}
export function pointer(s,e){const id=e.drag?e.hit:e.selected;if(!e.drag&&MATERIALS.some(m=>m.id===e.hit))return {selected:e.hit};if(!MATERIALS.some(m=>m.id===id))return {selected:null};const r=s.turns[id]??0,anchor=shape(id,r)[0];return {selected:id,action:{type:'place',id,x:Math.floor((e.to.x-BOARD.x)/62)-anchor[0],y:Math.floor((e.to.y-BOARD.y)/62)-anchor[1],r}};}
export const solution=[{type:'place',id:'green',x:0,y:0,r:0},{type:'place',id:'blue',x:0,y:1,r:0},{type:'place',id:'gold',x:1,y:1,r:1}];
export const game={id:'synthesis',title:'星尘合成台',kicker:'有限材料 · 覆盖顺序 · 目标显影',goal:'用完三片材料，做出上方纹章。后铺的颜色会盖住旧颜色。',height:590,create,reduce,complete,draw,pointer,solution,
 instructions:['点一片材料，再点板上的落点，也可拖入；金点对应目标格。','材料可以整体转90°，不能切开；整片须在板内。','后放覆盖先放。每片只能用一次，全部用完且图案相同才完成。','铺错可以免费撤销，材料与旧颜色一起恢复。'],
 controls:(s,id)=>[{id:'rotate',label:'材料转90° ↻',quick:true,disabled:!MATERIALS.some(m=>m.id===id)||s.used.includes(id),action:{type:'rotate',id}}],
 status:s=>`已用 ${s.used.length}/3 片 · 吻合 ${s.board.filter((c,i)=>c===TARGET[i]).length}/9 格`,hint:()=> '想想最后必须看见哪些颜色。现在不正确的格子，能否在后面被覆盖？',finish:'星尘纹章已经显影。被盖住的颜色，也参与了这次完成。',describe:s=>({boardGeometry:BOARD,target:TARGET,materials:MATERIALS,lastOverwrite:s.last?.overwritten??0})};
