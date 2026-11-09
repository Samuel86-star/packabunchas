import {FRIENDS} from '../levels.js';
import {newAttempt,move,rotate,undo,turnCabin,holdCabin,occupied,validLayout} from '../core.js';

const shape=(n,id,extra={})=>({...FRIENDS[n],id,initialRotation:0,...extra});
const four=()=>[shape(0,'A'),shape(1,'B'),shape(2,'C'),shape(3,'D')];
const board=rows=>rows.flatMap((r,y)=>[...r].flatMap((c,x)=>c==='X'?[[x,y]]:[]));
const square=['XXXX','XXXX','XXXX','XXXX'],wing=['XXXXXX','XXXXXX','XXXX..'];
const sqSolution={A:{x:0,y:0,r:0},B:{x:0,y:3,r:0},C:{x:1,y:0,r:3},D:{x:1,y:1,r:0}};
const wingSolution={B:{x:2,y:0,r:0},A:{x:3,y:1,r:1},D:{x:0,y:0,r:0},C:{x:0,y:1,r:1}};
const pack=(id,rows,solution)=>({id,version:1,width:rows[0].length,height:rows.length,board:board(rows),pieces:four(),solution,goal:'fill'});
const m=(id,pose,text)=>({type:'move',id,pose,text});
const t=(index,text)=>({type:'turn',index,text});
const placementSteps=l=>Object.entries(l.solution).map(([id,p])=>m(id,p,`请${l.pieces.find(x=>x.id===id).name}坐到这里。观察留下的空缺。`));
const ub=pack('UB',wing,wingSolution),fr=pack('FR',square,sqSolution);
const hx=pack('HX',wing,wingSolution);hx.pieces=hx.pieces.map(p=>({...p,heavy:true,initialRotation:hx.solution[p.id].r}));
const ib={id:'IB',version:1,width:4,height:4,board:board(square),pieces:[shape(0,'A',{heavy:true}),shape(1,'B')],cabin:{x:0,y:0,size:4},goal:'seats',initialPlacements:{A:{x:0,y:0,r:0},B:{x:0,y:3,r:0}},seats:{A:{x:1,y:0,r:1},B:{x:0,y:3,r:0}}};
const po={id:'PO',version:1,width:6,height:3,board:board(['XXXXXX','XXXXXX','XXXXXX']),pieces:[shape(0,'A',{heavy:true}),shape(0,'B',{heavy:true,initialRotation:2,name:'同形旅伴',color:['#ffe4a0','#efa653']})],cabin:{x:0,y:0,size:3},cabins:[{x:0,y:0,size:3},{x:3,y:0,size:3}],gears:true,goal:'seats',initialPlacements:{A:{x:0,y:0,r:0},B:{x:4,y:0,r:2}},seats:{A:{x:0,y:0,r:1},B:{x:3,y:1,r:3}}};
const uk={id:'UK',version:1,width:6,height:3,board:board(['XXXXXX','XXXXXX','XXXXXX']),pieces:[shape(0,'A',{heavy:true}),shape(1,'B')],cabin:{x:0,y:0,size:3},cabins:[{x:0,y:0,size:3},{x:3,y:0,size:3}],goal:'seats',initialPlacements:{A:{x:0,y:0,r:0},B:{x:1,y:0,r:0}},seats:{A:{x:0,y:0,r:1},B:{x:1,y:2,r:0}}};
const rr={id:'RR',version:1,width:6,height:3,board:board(['XXXXXX','XXXXXX','XXXXXX']),pieces:[shape(0,'A',{locked:true,cabinIndex:0}),shape(2,'B',{locked:true,cabinIndex:1})],cabin:{x:0,y:0,size:3},cabins:[{x:0,y:0,size:3},{x:3,y:0,size:3}],gears:true,clutch:true,goal:'ports',initialPlacements:{A:{x:0,y:0,r:0},B:{x:3,y:0,r:0}},ports:[1,1]};
export const experiments={
 UB:{level:ub,title:'先读船的缺口',goal:'把四位伙伴全部放进这艘不规则小船。',hint:'右下少了两格。先想谁能完整占住右侧长边。',steps:placementSteps(ub),trap:m('B',{x:0,y:0,r:0},'条条横放在左上看似合理，但保持它不动时，其余三位无法全部放入。'),kind:'核心关卡'},
 CN:{level:pack('CN',square,sqSolution),title:'拼好，还是安顿好？',goal:'拼满小船。可切换伙伴／素色，看同一题的感受。',hint:'切换只改变外观与完成文案，形状、答案和操作完全相同。',steps:placementSteps(fr),kind:'反馈 A/B'},
 HX:{level:hx,title:'先只想放在哪里',goal:'伙伴朝向已固定。只拖动，把小船拼满。',hint:'这一题不转伙伴、不转船舱，只练习辨认空缺。',steps:placementSteps(hx),kind:'教学对照'},
 TK:{level:pack('TK',square,sqSolution),alternate:pack('TK',wing,wingSolution),title:'同伴相同，船形不同',goal:'用同样四位伙伴拼满船舱；可切换第二艘船。',hint:'换船后，长条的位置要重新判断。不是把原答案整体旋转。',steps:placementSteps(fr),kind:'关卡组合'},
 FR:{level:fr,title:'留下一整条空间',goal:'给四位伙伴找到位置，特别留意条条。',hint:'条条竖在第二列，会把剩余空间切成两块；空格够也未必放得下。',steps:placementSteps(fr),trap:m('B',{x:1,y:0,r:1},'条条把空间切开。保持这个位置不动，其余伙伴无法全部放入。'),kind:'空间预留'},
 IB:{level:ib,title:'满了还不够，要对位',goal:'两位都要盖住同色的虚线座位；弯弯只能借船舱转身。',hint:'座位不随船舱转。先想转完以后，条条还在不在它的位置。',steps:[m('B',null,'先请条条回候船口袋，避免一起转走。'),t(0,'弯弯借舱顺时针转90°，落到固定座位。'),m('B',{x:0,y:3,r:0},'再让条条回来。两位同时对位才完成。')],kind:'候选目标规则'},
 PO:{level:po,title:'一起借左舱转身',goal:'两位重型伙伴都要对上座位；转一舱，另一舱反向转。',hint:'两位在不同船舱会向相反方向转。能否先把它们放进同一舱？',steps:[m('B',{x:1,y:0,r:2},'先让黄色旅伴来到左舱。两位都完整在同一舱内。'),t(0,'转左舱：两位朝同一方向一起转。'),m('B',{x:3,y:1,r:3},'把黄色旅伴移回右舱座位。')],kind:'中间态规划'},
 UK:{level:uk,title:'先让出转身边界',goal:'让弯弯借左舱转身，再把条条安排到底部座位。',hint:'条条横跨两舱，船舱无法转动；先把它挪回口袋或其他合法位置。',steps:[m('B',null,'暂时回口袋不是倒退，是解除跨舱阻挡。'),t(0,'边界空出来了，左舱现在可以转。'),m('B',{x:1,y:2,r:0},'条条最后回来，完成整次安排。')],kind:'核心顺序'},
 RR:{level:rr,title:'把两枚舱印转向右',goal:'两舱的三角舱印都指向右侧；点“固定”可让一舱不联动。',hint:'转动一边，另一边反向；先让一边对齐，再固定它、调整另一边。',steps:[t(0,'左舱对齐右侧，但右舱反向转到了左侧。'),{type:'hold',index:0,text:'固定已经对齐的左舱。'},t(1,'右舱转一次，左舱保持原位。'),t(1,'右舱再转一次，两枚舱印都朝右。')],kind:'候选方位目标'},
 JS:{level:{id:'JS',goal:'photo'},title:'把旅途拼回一起',goal:'拖动六张碎片，拼出完整照片；拼对的相邻碎片会一起移动。',hint:'先拼出一小组，再把整组拖去接上另一组。不必放在固定位置。',kind:'可跳过的照片小玩法'},
};
export function make(id,variant=false){const e=experiments[id];if(id==='JS')return {tiles:{0:[0,0],1:[2,0],2:[4,0],3:[0,3],4:[2,3],5:[4,3]},history:[]};return newAttempt(variant&&e.alternate?e.alternate:e.level);}
export function levelFor(id,variant=false){return variant&&experiments[id].alternate?experiments[id].alternate:experiments[id].level;}
export function sameCells(p,a,b){return a&&b&&occupied(p,a).map(String).sort().join('|')===occupied(p,b).map(String).sort().join('|');}
export function done(id,a,variant=false){const l=levelFor(id,variant);if(id==='JS')return groups(a).length===1;if(!validLayout(l,a.placements))return false;if(l.goal==='ports')return l.ports.every((v,i)=>v===a.cabinTurns[i]);if(l.goal==='seats')return l.pieces.every(p=>sameCells(p,a.placements[p.id],l.seats[p.id]));return l.pieces.every(p=>a.placements[p.id]);}
export function act(id,a,action,variant=false){const l=levelFor(id,variant);if(id==='JS'){if(action.type==='undo'){if(!a.history.length)return false;a.tiles=a.history.pop();return true;}return action.type==='photo'&&movePhoto(a,action.id,action.x,action.y);}switch(action.type){case'move':return move(l,a,action.id,action.pose);case'rotate':return rotate(l,a,action.id);case'turn':return turnCabin(l,a,action.index);case'hold':return holdCabin(l,a,action.index);case'undo':return undo(a,l);default:return false;}}
export function stepsFor(id,variant=false){if(id==='JS')return [0,1,2,3,4,5].map(n=>({type:'photo',id:n,x:n%3+1,y:Math.floor(n/3)+1,text:n===0?'先把左上照片放到中间。':'让画面正确相接。相邻且位置正确的碎片会自动组成一组。'}));return variant&&experiments[id].alternate?placementSteps(experiments[id].alternate):experiments[id].steps;}
export function groups(a){const remaining=new Set(Object.keys(a.tiles).map(Number)),out=[];while(remaining.size){const g=[remaining.values().next().value];remaining.delete(g[0]);for(let k=0;k<g.length;k++)for(const j of remaining){const i=g[k],dx=j%3-i%3,dy=Math.floor(j/3)-Math.floor(i/3);if(Math.abs(dx)+Math.abs(dy)===1&&a.tiles[j][0]-a.tiles[i][0]===dx&&a.tiles[j][1]-a.tiles[i][1]===dy){remaining.delete(j);g.push(j);}}out.push(g);}return out;}
export function movePhoto(a,id,x,y){if(!Number.isInteger(x)||!Number.isInteger(y)||!a.tiles[id])return false;const group=groups(a).find(g=>g.includes(Number(id)));const dx=x-a.tiles[id][0],dy=y-a.tiles[id][1];if(!dx&&!dy)return false;const next=structuredClone(a.tiles);for(const i of group)next[i]=[next[i][0]+dx,next[i][1]+dy];const cells=Object.values(next);if(cells.some(([x,y])=>x<0||x>=5||y<0||y>=4)||new Set(cells.map(String)).size!==6)return false;a.history.push(structuredClone(a.tiles));a.tiles=next;return true;}
