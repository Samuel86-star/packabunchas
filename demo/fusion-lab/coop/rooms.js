import {randomBytes} from 'node:crypto';import {create,reduce,complete} from './model.js';
export const TTL=2*60*60*1000;
export function createRooms(clock=()=>Date.now()){const rooms=new Map(),error=(message,status=400)=>Object.assign(new Error(message),{status});
 function sweep(){for(const [id,r]of rooms)if(clock()-r.touched>TTL)rooms.delete(id);}
 function room(id){sweep();const r=rooms.get(id);if(!r)throw error('房间已失效，请重新创建。',404);return r;}
 function member(r,token){const i=r.players.findIndex(p=>p.token===token);if(i<0)throw error('此窗口没有席位。',403);return i;}
 const player=()=>({token:randomBytes(24).toString('hex'),seq:0,lastCommand:null,lastSeen:clock()});
 function view(r,i){return {id:r.id,revision:r.revision,seat:i,seq:r.players[i].seq,phase:r.closed?'closed':r.players.length<2?'waiting':complete(r.state)?'complete':'building',state:structuredClone(r.state),other:r.players[1-i]?{online:clock()-r.players[1-i].lastSeen<6000}:null,requests:{...r.requests},proposal:r.proposal?{...r.proposal}:null,history:r.history.length};}
 return {create(){sweep();if(rooms.size>=100)throw error('试玩房间已满。',429);let id;do{id=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(id));const r={id,players:[player()],state:create(),revision:0,touched:clock(),history:[],requests:{},proposal:null,closed:false};rooms.set(id,r);return {token:r.players[0].token,...view(r,0)};},join(id){const r=room(id);if(r.closed||r.players.length>=2)throw error('房间已满或已结束。');r.players.push(player());r.revision++;r.touched=clock();return {token:r.players[1].token,...view(r,1)};},get(id,token){const r=room(id),i=member(r,token);r.players[i].lastSeen=clock();r.touched=clock();return view(r,i);},
 command(id,token,{seq,revision,action}={}){const r=room(id),i=member(r,token),p=r.players[i];if(!Number.isInteger(seq)||seq<1||!action||typeof action.type!=='string')throw error('操作格式不正确。');const signature=JSON.stringify([revision,Object.entries(action).sort(([a],[b])=>a.localeCompare(b))]);if(seq<=p.seq){if(seq===p.seq&&signature===p.lastCommand)return view(r,i);throw error('状态已变化，请同步后重试。',409);}if(seq!==p.seq+1||revision!==r.revision)throw error('伙伴刚更新了现场，请同步后重试。',409);if(r.closed)throw error('房间已结束。');
 if(action.type==='leave')r.closed=true;
 else{if(r.players.length<2)throw error('等另一位真实伙伴加入再共同开工。');
 if(action.type==='request'){const target=r.state.pieces.find(v=>v.id===action.id);if(!target||target.owner===i)throw error('请选择伙伴或公共托盘的模块。');r.requests[action.id]=i;}
 else if(action.type==='propose'){if(!['undo','reset'].includes(action.kind)||action.kind==='undo'&&!r.history.length)throw error('没有可以撤销的步骤。');r.proposal={kind:action.kind,by:i};}
 else if(action.type==='cancel'){if(!r.proposal)throw error('没有待确认请求。');r.proposal=null;}
 else if(action.type==='accept'){if(!r.proposal||r.proposal.by===i)throw error('需要另一位伙伴确认。');if(r.proposal.kind==='undo')r.state=r.history.pop();else{r.state=create();r.history=[];}r.requests={};r.proposal=null;}
 else{const out=reduce(r.state,i,action);if(out.state===r.state)throw error(out.message);r.history.push(structuredClone(r.state));r.state=out.state;r.proposal=null;if(action.id)delete r.requests[action.id];}}
 p.seq=seq;p.lastCommand=signature;p.lastSeen=clock();r.touched=clock();r.revision++;return view(r,i);}};
}
