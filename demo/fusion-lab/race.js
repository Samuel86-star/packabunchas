// A fixed, shared three-board set. Coordinates are deliberately data, not a solver.
export const RULES_VERSION='race-2';
export const BOARDS=[
 Array.from({length:12},(_,i)=>[i%3,Math.floor(i/3)]),
 [[0,0],[1,0],[2,0],[3,0],[0,1],[2,1],[0,2],[1,2],[2,2],[3,2],[1,3],[2,3]],
 Array.from({length:12},(_,i)=>[i%3+(i<6?0:1),Math.floor(i/3)])
];
export const BOARD={x:54,y:110,u:62};
export const boardLayout=round=>({...BOARD,x:(360-(Math.max(...BOARDS[round].map(c=>c[0]))+1)*BOARD.u)/2});
const BASE=[[0,0],[0,1],[1,1]], COLORS=['#c58976','#9baa83','#d0ae76','#91a3a4'];
const ids=['a','b','c','d'];
const SETS=[ [BASE,BASE,BASE,BASE], [[[0,0],[0,1],[0,2],[1,2]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[1,0],[1,1],[2,1]]], [BASE,[[0,0],[1,0],[2,0]],BASE,[[0,0],[1,0],[2,0]]] ];
const clone=x=>JSON.parse(JSON.stringify(x));
const empty=(round=0)=>SETS[round].map((cells,i)=>({id:ids[i],cells:clone(cells),r:0,flip:false,x:null,y:null}));
export function shape(p){let cells=(p.cells||BASE).map(([x,y])=>[p.flip?-x:x,y]);for(let i=0;i<p.r;i++)cells=cells.map(([x,y])=>[-y,x]);const mx=Math.min(...cells.map(c=>c[0])),my=Math.min(...cells.map(c=>c[1]));return cells.map(([x,y])=>[x-mx,y-my]);}
const geometry=s=>clone(s.pieces);
const snapshot=s=>({pieces:geometry(s)});
const nowOf=(s,a)=>Number.isFinite(a?.now)?a.now:(s.now??0);
export function create(){return {version:RULES_VERSION,phase:'ready',round:0,pieces:empty(),geometryHistory:[],rounds:[],events:[],best:null,previousBest:null,now:0,startedAt:null,deadline:null,replay:null};}
export function restore(s){return s?.version===RULES_VERSION?s:{...create(),best:s?.best?.version===RULES_VERSION?clone(s.best):null};}
export function tick(s,now){if(s.best&&s.best.version!==RULES_VERSION)s={...s,best:null};if(s.previousBest&&s.previousBest.version!==RULES_VERSION)s={...s,previousBest:null,phase:s.phase==='replay'?'finished':s.phase,replay:null};if(!Number.isFinite(now))return s;const t=Math.max(s.now||0,now);if(s.phase==='running'&&t>=s.deadline)return {...s,now:t,phase:'slow'};return t===s.now?s:{...s,now:t};}
function event(s,type,now){return [...s.events,{type,at:Math.max(0,now-s.startedAt),pieces:geometry(s)}];}
function isFilled(s){const mask=new Set(BOARDS[s.round].map(c=>c.join(','))),occupied=new Set();for(const p of s.pieces){if(p.x===null)return false;for(const [dx,dy] of shape(p)){const k=[p.x+dx,p.y+dy].join(',');if(!mask.has(k)||occupied.has(k))return false;occupied.add(k);}}return occupied.size===mask.size;}
function finishRound(s,now,solved){const timed=s.phase==='running'&&solved;const record={solved,timed,elapsed:timed?now-s.startedAt:null,events:s.events,final:geometry(s)};const rounds=[...s.rounds,record];if(s.round<2)return {...s,phase:'between',rounds,geometryHistory:[]};const score={version:RULES_VERSION,completed:rounds.filter(r=>r.timed).length,total:rounds.reduce((sum,r)=>sum+(r.elapsed??0),0),rounds:clone(rounds)};const best=s.best,better=!best||score.completed>best.completed||(score.completed===best.completed&&score.total<best.total);return {...s,phase:'finished',rounds,score,previousBest:clone(best||score),best:clone(better?score:best),geometryHistory:[]};}
export function reduce(original,a){const s=tick(original,nowOf(original,a)),now=s.now,fail=message=>({state:s,message,history:false}),out=(state,message)=>({state,message,history:false});
 if(a?.type==='start'&&(s.phase==='ready'||s.phase==='between')){const round=s.phase==='between'?s.round+1:0;return out({...s,phase:'running',round,pieces:empty(round),geometryHistory:[],events:[],startedAt:now,deadline:now+60000,now},'计时开始。完整填满棋盘；超时仍可慢慢想。');}
 if(a?.type==='skip'&&s.phase==='slow')return out(finishRound(s,now,false),'本轮未计成绩，可继续下一轮。');
 if(a?.type==='replay'&&s.phase==='finished'&&s.previousBest)return out({...s,phase:'replay',replay:{round:0,index:0}},'正在回看保存的最佳；按步查看真实操作。');
 if(a?.type==='replay-exit'&&s.phase==='replay')return out({...s,phase:'finished',replay:null},'回到比赛结果。');
 if(a?.type==='replay-step'&&s.phase==='replay'){let {round,index}=s.replay;const logs=s.previousBest.rounds;let flat=logs.flatMap((r,i)=>[{round:i,index:0},...r.events.map((_,j)=>({round:i,index:j+1}))]);let i=flat.findIndex(f=>f.round===round&&f.index===index);i=Math.max(0,Math.min(flat.length-1,i+(a.delta<0?-1:1)));return out({...s,replay:flat[i]},'回放每一步保存的真实操作。');}
 if(!['running','slow'].includes(s.phase))return fail('请先主动开始这一轮。');
 const p=s.pieces.find(q=>q.id===a?.id);if(!p)return fail('先选择一块拼片。');
 if(a.type!=='rotate'&&a.type!=='flip'&&a.type!=='place'&&a.type!=='return')return fail('请选择拼片操作。');
 let next={...p};if(a.type==='rotate')next.r=(p.r+1)%4;if(a.type==='flip')next.flip=!p.flip;if(a.type==='return'){next.x=null;next.y=null;}
 if(a.type==='place'){if(!Number.isInteger(a.x)||!Number.isInteger(a.y))return fail('请选择完整落点。');next.x=a.x;next.y=a.y;}
 if(JSON.stringify(next)===JSON.stringify(p))return fail('拼片位置没有改变。');
 if(next.x!==null){const board=new Set(BOARDS[s.round].map(c=>c.join(','))),occupied=new Set(s.pieces.filter(q=>q.id!==p.id&&q.x!==null).flatMap(q=>shape(q).map(([x,y])=>[q.x+x,q.y+y].join(','))));if(shape(next).some(([x,y])=>!board.has([next.x+x,next.y+y].join(','))||occupied.has([next.x+x,next.y+y].join(','))))return fail('整块必须在棋盘内，且不能与其他拼片重叠。');}
 let updated={...s,pieces:s.pieces.map(q=>q.id===p.id?next:q),geometryHistory:[...s.geometryHistory,snapshot(s)]};updated.events=event(updated,a.type,now);if(isFilled(updated))updated=finishRound(updated,now,true);return out(updated,isFilled(updated)?'完成本轮。':'已调整拼片。');}
export function canUndo(s){return ['running','slow'].includes(s.phase)&&s.geometryHistory.length>0;}
export function undoSession(session,nowMs){const s=tick(session.state,nowMs);if(!canUndo(s))return {...session,state:s};let next={...s,pieces:clone(s.geometryHistory.at(-1).pieces),geometryHistory:s.geometryHistory.slice(0,-1)};next.events=event(next,'undo',next.now);return {...session,state:next};}
export function reset(s){return {...create(),best:clone(s.best?.version===RULES_VERSION?s.best:null),previousBest:null,now:s.now};}
export function complete(s){return s.phase==='finished';}
function text(c,t,x,y,size=13,color='#604730'){c.font=`${size}px Journal,serif`;c.fillStyle=color;c.textAlign='center';const m=c.measureText(t);c.textBaseline='alphabetic';c.fillText(t,x,y+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);}
function piece(c,p,x,y,u,selected){const cells=shape(p);c.fillStyle=COLORS[ids.indexOf(p.id)];c.strokeStyle=selected?'#6c492f':'#92765b';c.lineWidth=selected?3:1;for(const [dx,dy] of cells){c.beginPath();c.roundRect(x+dx*u+2,y+dy*u+2,u-4,u-4,7);c.fill();c.stroke();}const [dx,dy]=cells[0];c.fillStyle='#604730';c.beginPath();c.arc(x+(dx+.28)*u,y+(dy+.28)*u,2.5,0,7);c.fill();}
export function draw(c,s,{selected}){const hits=[];let round=s.round,pieces=s.pieces;if(s.phase==='replay'){round=s.replay.round;const e=s.previousBest.rounds[round].events[s.replay.index-1];pieces=e?e.pieces:empty(round);}text(c,`第 ${round+1} / 3 轮 · ${s.phase==='running'?`剩余 ${Math.max(0,Math.ceil((s.deadline-s.now)/1000))} 秒`:s.phase==='slow'?'慢想中 · 不计本轮成绩':s.phase==='replay'?'对照记录回放':s.phase==='finished'?'本场结束':s.phase==='between'?'本轮已结束':'准备好再开始'}`,180,38,15);text(c,'选拼片后点棋盘，金点对应落点',180,76,13);
 const layout=boardLayout(round);for(const [x,y]of BOARDS[round]){c.fillStyle='#e1cba6';c.strokeStyle='#ae8d64';c.beginPath();c.roundRect(layout.x+x*62+2,BOARD.y+y*62+2,58,58,6);c.fill();c.stroke();hits.push({id:`cell:${x}:${y}`,x:layout.x+x*62,y:BOARD.y+y*62,w:62,h:62});}
 for(const p of pieces.filter(p=>p.x!==null))piece(c,p,layout.x+p.x*62,BOARD.y+p.y*62,62,selected===p.id);
 const replayEvent=s.phase==='replay'?s.previousBest.rounds[round].events[s.replay.index-1]:null;text(c,s.phase==='replay'?(replayEvent?`第 ${s.replay.index} 步 · ${({place:'放置',rotate:'旋转',flip:'翻面',return:'放回',undo:'撤销'}[replayEvent.type]||replayEvent.type)} · ${(replayEvent.at/1000).toFixed(1)} 秒`:'本轮初始状态'):'拼片台 · 可旋转、翻面或放回',180,393,13);pieces.forEach((p,i)=>{const x=(360-(pieces.length-1)*82-76)/2+i*82,y=412;c.fillStyle='#e8d2ae';c.strokeStyle=selected===p.id?'#745038':'#b79870';c.lineWidth=selected===p.id?2:1;c.beginPath();c.roundRect(x,y,76,116,10);c.fill();c.stroke();if(p.x===null){const cells=shape(p),w=Math.max(...cells.map(v=>v[0]))+1,h=Math.max(...cells.map(v=>v[1]))+1,u=Math.min(25,60/w,68/h);piece(c,p,x+(76-w*u)/2,y+14+(68-h*u)/2,u,selected===p.id);}else text(c,'已放入',x+38,y+49,12);text(c,`拼片 ${i+1}`,x+38,y+94,12);hits.push({id:p.id,x,y,w:76,h:116});});if(s.phase==='finished')text(c,`本次计时完成 ${s.score.completed}/3 · ${(s.score.total/1000).toFixed(1)} 秒`,180,560,14);return hits;}
export function pointer(s,e){if(!e.drag&&ids.includes(e.hit))return {selected:e.hit};const id=e.drag?e.hit:e.selected,p=s.pieces.find(p=>p.id===id);if(!p)return {selected:null};const anchor=shape(p)[0],layout=boardLayout(s.round),x=Math.floor((e.to.x-layout.x)/BOARD.u)-anchor[0],y=Math.floor((e.to.y-BOARD.y)/BOARD.u)-anchor[1];return {selected:id,action:{type:'place',id,x,y}};}
export const solution=[
 [{type:'start'},{type:'place',id:'a',x:0,y:0},{type:'rotate',id:'b'},{type:'rotate',id:'b'},{type:'place',id:'b',x:1,y:0},{type:'place',id:'c',x:0,y:2},{type:'rotate',id:'d'},{type:'rotate',id:'d'},{type:'place',id:'d',x:1,y:2}],
 [{type:'start'},{type:'place',id:'a',x:0,y:0},{type:'place',id:'b',x:1,y:0},{type:'flip',id:'c'},{type:'place',id:'c',x:1,y:2}],
 [{type:'start'},{type:'place',id:'a',x:0,y:0},{type:'place',id:'b',x:1,y:2},{type:'rotate',id:'c'},{type:'rotate',id:'c'},{type:'place',id:'c',x:1,y:0},{type:'place',id:'d',x:1,y:3}]
];
function bestProgress(s){if(!s.best)return '';const elapsed=s.startedAt===null?0:Math.max(0,s.now-s.startedAt);const count=s.best.rounds.filter((r,i)=>r.timed&&(i<s.round||(i===s.round&&(s.phase==='between'||s.phase==='finished'||elapsed>=r.elapsed)))).length;return ` · 最佳同期完成 ${count}/3`; }
export const game={id:'race',title:'星港拼装赛',kicker:'共同题组 · 自己的真实记录',goal:'三轮固定题组，每轮主动开始后限时 60 秒；完整填满才算完成。超时可继续慢想。',height:600,clock:true,create,restore,reduce,tick,undoSession,canUndo,reset,complete,draw,pointer,solution,
 instructions:['每轮自行开始计时；所有拼片共同填满棋盘，不重叠、不越界。','选择拼片后可旋转、翻面、放回；点棋盘或拖动，金点对应落点。','超时后可继续慢想或跳过；计时完成轮数优先，再比较这些轮次的总耗时。','只与同题组的个人真实最佳比较；赛后可逐步回看原有最佳（首次为本次记录），重赛不影响正式主线。'],
 controls:(s,id)=>{const playing=['running','slow'].includes(s.phase);return [
 ...(['ready','between'].includes(s.phase)?[{id:'start',label:s.phase==='ready'?'开始第一轮':'开始下一轮',action:{type:'start'}}]:[]),
 ...(playing?['rotate','flip','return'].map((type,i)=>({id:type,label:['旋转 ↻','翻面','放回'][i],quick:false,disabled:!s.pieces.some(p=>p.id===id),action:{type,id}})):[]),
 ...(s.phase==='slow'?[{id:'skip',label:'跳过本轮',action:{type:'skip'}}]:[]),
 ...(s.phase==='finished'&&s.previousBest?[{id:'replay',label:'回看对照记录',action:{type:'replay'}}]:[]),
 ...(s.phase==='replay'?[{id:'prev',label:'上一步',action:{type:'replay-step',delta:-1}},{id:'next',label:'下一步',action:{type:'replay-step',delta:1}},{id:'exit',label:'返回结果',action:{type:'replay-exit'}}]:[])];},
 status:s=>s.phase==='finished'?`本次 ${s.score.completed}/3 · ${(s.score.total/1000).toFixed(1)} 秒；个人最佳 ${s.best.completed}/3 · ${(s.best.total/1000).toFixed(1)} 秒`:s.phase==='replay'?`回放第 ${s.replay.round+1} 轮 · 第 ${s.replay.index} 步`:`已计时完成 ${s.rounds.filter(r=>r.timed).length}/3 轮${bestProgress(s)}`,
 hint:()=> '先观察凹角与窄口：哪块能覆盖那里，又不会给其他拼片留下无法填补的空隙？',finish:'三轮已结束。记录只与自己的同题组成绩比较。',describe:s=>({boardGeometry:boardLayout(s.phase==='replay'?s.replay.round:s.round),boards:BOARDS,phase:s.phase})};
