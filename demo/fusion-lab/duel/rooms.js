import {randomBytes} from 'node:crypto';
import {createBoard,reduce,filled,publicBoard} from './model.js';
export const COUNTDOWN=2000,TTL=2*60*60*1000;
export function createRooms(clock=()=>Date.now()){
 const rooms=new Map();const error=(message,status=400)=>Object.assign(new Error(message),{status});
 function sweep(){const now=clock();for(const [id,r]of rooms)if(now-r.touched>TTL)rooms.delete(id);}
 function room(id){sweep();const r=rooms.get(id);if(!r)throw error('房间已结束或服务重启，请创建新房间。',404);return r;}
 function member(r,token){const i=r.players.findIndex(p=>p.token===token);if(i<0)throw error('此窗口没有房间席位，请用房间号加入。',403);return i;}
 function player(){return {token:randomBytes(24).toString('hex'),ready:false,board:createBoard(),seq:0,lastCommand:null,lastSeen:clock(),finishedAt:null};}
 function view(r,i){const now=clock(),mine=r.players[i],other=r.players[1-i];return {id:r.id,revision:r.revision,round:r.round,phase:r.phase,startAt:r.startAt,now,winner:r.winner,reason:r.reason,seat:i,ready:mine.ready,seq:mine.seq,finishedAt:mine.finishedAt,mine:publicBoard(mine.board),other:other?{ready:other.ready,online:now-other.lastSeen<5000,placed:other.board.pieces.filter(p=>p.x!==null).length,total:other.board.pieces.length,finishedAt:other.finishedAt,...(r.phase==='review'?{board:publicBoard(other.board)}:{})}:null};}
 return {
 create(){sweep();if(rooms.size>=100)throw error('试玩房间已满，请稍后再试。',429);let id;do{id=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(id));const p=player(),r={id,players:[p],revision:0,round:0,phase:'waiting',startAt:null,winner:null,reason:'',touched:clock()};rooms.set(id,r);return {token:p.token,...view(r,0)};},
 join(id){const r=room(id);if(r.players.length>=2||r.phase!=='waiting')throw error('房间已有两位玩家或已开始。');const p=player();r.players.push(p);r.revision++;r.touched=clock();return {token:p.token,...view(r,1)};},
 get(id,token){const r=room(id),i=member(r,token);r.players[i].lastSeen=clock();r.touched=clock();return view(r,i);},
 command(id,token,{seq,round,action}={}){const r=room(id),i=member(r,token),p=r.players[i],now=clock();if(!Number.isInteger(seq)||seq<1||!action||typeof action.type!=='string')throw error('操作格式不正确。');const signature=JSON.stringify([round,Object.entries(action).sort(([a],[b])=>a.localeCompare(b))]);if(seq<=p.seq){if(seq===p.seq&&signature===p.lastCommand)return view(r,i);throw error('操作状态已变化，请等待同步后重试。',409);}if(seq!==p.seq+1||round!==r.round)throw error('操作状态已变化，请等待同步后重试。',409);if(r.phase==='closed')throw error('对局已关闭。');
 let changed=false;
 if(action.type==='leave'){r.phase='closed';r.reason='玩家离开，房间已结束。';changed=true;}
 else if(action.type==='ready'&&(r.phase==='waiting'||r.phase==='review')){if(p.ready)throw error('已准备。');p.ready=true;changed=true;if(r.players.length===2&&r.players.every(q=>q.ready)){if(r.phase==='review')r.round=(r.round+1)%3;for(const q of r.players){q.ready=false;q.board=createBoard(r.round);q.finishedAt=null;}r.phase='running';r.startAt=now+COUNTDOWN;r.winner=null;r.reason='';}}
 else if(['place','rotate','flip','return','undo'].includes(action.type)){if(!['running','review'].includes(r.phase)||now<r.startAt)throw error('等待双方准备与共同倒计时结束。');if(p.ready||p.finishedAt!==null)throw error('本轮已完成或已准备下一题。');const next=reduce(p.board,action);if(next===p.board)throw error('这个动作不能放下或没有改变，可以换个位置。');p.board=next;changed=true;if(filled(next)){p.finishedAt=now;if(r.phase==='running'){const other=r.players[1-i];if(!other||now-other.lastSeen>=5000){r.phase='review';r.reason='对手暂时断线，本轮只记录完成，不判胜负。';}else{r.winner=i;r.phase='review';r.reason=`${i===0?'甲':'乙'}方先完成，另一方可继续慢想。`;}}}}
 else throw error('当前阶段不能执行这个动作。');
 if(changed){p.seq=seq;p.lastCommand=signature;p.lastSeen=now;r.touched=now;r.revision++;}return view(r,i);}
 };
}
