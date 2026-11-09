import * as B from '../fusion-lab/bridge.js';
import {rejectCause} from '../fusion-lab/voxel-rules.js';
import {createSession,commitSession,applyAction,undoSession} from '../fusion-lab/session.js';
import {magneticCell} from './gestures.js';
import {LEVEL} from './level.js';
import {SOLUTIONS} from './solution-data.js';
export const SAVE_KEY=LEVEL.saveKey;
export function create(){return {session:createSession(B.game),mode:'overall',drag:null,collapsed:false,outcome:null,hint:null,sound:true};}
// Bound the persisted undo stack to 200 entries. `dropped` counts truncated entries so the
// moves/history invariant survives truncation (and forgery stays detectable).
const HISTORY_MAX=200;
function commit(m,state){const session=commitSession(m.session,state,{limit:HISTORY_MAX});return session===m.session?m:{...m,session};}
function action(m,a){const r=applyAction(B.game,m.session,a,{limit:HISTORY_MAX});return {...m,session:r.session};}
export function orientation(id,r,axis,direction=1){if(!B.IDS.includes(id)||!B.ORIENTATIONS[id][r]||!['X','Y','Z'].includes(axis)||![-1,1].includes(direction))return r;let cs=B.ORIENTATIONS[id][r];for(let n=0;n<(direction===1?1:3);n++)cs=B.turn(cs,axis);return B.ORIENTATIONS[id].findIndex(o=>JSON.stringify(o)===JSON.stringify(cs));}
// A rejected drop has to say why, or a red frame is just a dead end: the same
// cross looks the same for "too thick to fit", "sticks out" and "hits a piece".
// The geometry is classified by the kernel; the level-flavoured text stays here.
function rejection(s,id,pose){
 const cause=rejectCause(B,LEVEL.bounds,B.cells,B.fits,s,id,pose,s.turns[id]);
 const text={thick:'这块太厚，放不进两层',layer:pose.z?'上层放不下这块，放到下层':'下层放不下这块，放到上层',bounds:'有一格伸到工作台外',overlap:`和 ${cause.with} 重叠了`,none:'这里放不下'}[cause.code];
 return {...cause,text};
}
// While a piece is held it tracks the finger exactly, so `pose` stays fractional.
// `cell` is the grid cell it would drop into, and that is where legality is judged
// and where the landing footprint is drawn. Snapping happens on release.
// Every legal way to finish this level, found once so a hint can point at a real
// solution instead of guessing one.
const spotName=(x,y)=>LEVEL.spotNames[y][x];
const span=(id,turn)=>Math.max(...B.ORIENTATIONS[id][turn].map(c=>c[2]))+1;
const agrees=(s,sol,id)=>{const p=s.poses[id];return !!p&&p.x===sol.poses[id].x&&p.y===sol.poses[id].y&&p.z===sol.poses[id].z&&s.turns[id]===sol.turns[id];};
const cellsOf=(id,turn,p)=>B.ORIENTATIONS[id][turn].map(c=>[c[0]+p.x,c[1]+p.y,c[2]+p.z]);
// A hint has to be checkable, so it names the rule the move obeys, not just a spot.
// The rules come from the level's goal bands: vacating or blocking a hollow
// band, filling a solid one.
const goalSet=solid=>new Set(LEVEL.goals.filter(g=>g.solid===solid).flatMap(g=>g.cells.map(([x,y])=>[x,y,g.z].join(','))));
function hintReason(from,to,id,turn,moved){
 if(!moved)return '';
 const hollow=goalSet(false),solid=goalSet(true),key=c=>c.join(','),old=cellsOf(id,from.turn,from.pose),now=cellsOf(id,turn,to);
 if(old.some(c=>hollow.has(key(c)))&&!now.some(c=>hollow.has(key(c))))return LEVEL.rulesText.vacated;
 if(!old.some(c=>hollow.has(key(c)))&&now.some(c=>hollow.has(key(c))))return LEVEL.rulesText.blocked;
 if(now.some(c=>solid.has(key(c))))return LEVEL.rulesText.filled;
 return LEVEL.rulesText.forced;}
export function hint(m){
 const s=m.session.state,placed=B.IDS.filter(id=>s.poses[id]);
 const sols=SOLUTIONS;
 if(!sols.length)return null;
 const ranked=sols.map(sol=>({sol,ok:B.IDS.filter(id=>s.poses[id]&&agrees(s,sol,id)).length,
  near:placed.length?Math.min(...placed.map(id=>Math.hypot(sol.poses[id].x-s.poses[id].x,sol.poses[id].y-s.poses[id].y))):0}))
  .sort((a,b)=>b.ok-a.ok||a.near-b.near);
 const best=ranked[0].sol;
 const wrong=placed.find(id=>!agrees(s,best,id));
 if(wrong){
  // The fix target must be legal against the CURRENT board: another misplaced
  // piece can still sit on it. Take the first solution whose target fits; if
  // none does, the piece goes back to the drawer instead of being forced in.
  const fix=ranked.map(r=>r.sol).find(sol=>B.fits(s,wrong,sol.poses[wrong],sol.turns[wrong]));
  if(!fix)return {id:wrong,turn:s.turns[wrong],cell:null,fix:'return',text:`${wrong} 摆错了：它挡着其他构件的位置。先把 ${wrong} 收回构件架，再一件一件摆。`};
  const to=fix.poses[wrong],turn=fix.turns[wrong],from={pose:s.poses[wrong],turn:s.turns[wrong]};
  const moved=from.pose.x!==to.x||from.pose.y!==to.y||from.pose.z!==to.z,shape=span(wrong,turn)===1?'躺平':'立着两格高';
  const reason=moved?hintReason(from,{x:to.x,y:to.y,z:to.z},wrong,turn,true):`朝向不对：它得${shape}放`;
  return {id:wrong,turn,cell:{...to},fix:true,text:`${wrong} 摆错了：${reason}。${wrong} 应该放在${to.z?'上层':'下层'}的${spotName(to.x,to.y)}，${shape}放。`};
 }
 const next=B.IDS.find(id=>!s.poses[id]);
 if(!next)return {id:null,cell:null,turn:null,fix:false,text:'三件都到位了。按「试跑」看两条路通不通。'};
 const to=best.poses[next],turn=best.turns[next],cur=span(next,s.turns[next]),want=span(next,turn);
 const shape=want===1?'躺平':'立着两格高';
 const text=cur>2
  ?`${next} 必须先翻过来：它现在立着有三格高，两层放不进去。翻好后要${shape}，放在${to.z?'上层':'下层'}的${spotName(to.x,to.y)}。`
  :`${next} 要${shape}，放在${to.z?'上层':'下层'}的${spotName(to.x,to.y)}。`;
 return {id:next,turn,cell:{...to},fix:false,text};}
export function candidate(m){if(!m.drag?.pose)return null;
 const {id,pose}=m.drag,s=m.session.state,local=B.ORIENTATIONS[id][s.turns[id]];
 const cap=m.drag.cell??{x:Math.round(pose.x),y:Math.round(pose.y)},cell={x:cap.x,y:cap.y,z:pose.z};
 const cells=local.map(c=>c.map((n,i)=>n+[cell.x,cell.y,cell.z][i])),valid=B.fits(s,id,cell);
 return {pose,cell,cells,valid,reason:valid?null:rejection(s,id,cell)};}
// Every recorded state is legal. A held placed piece is detached on its first
// rotation; invalid release restores its original pose AND orientation as an
// undoable recovery. Shelf rotations remain after a rejected drop.
function recover(m){const d=m.drag;if(!d)return m;let next=m;if(d.turned&&d.origin){const s=m.session.state;next=commit(m,{...s,poses:{...s.poses,[d.id]:d.origin},turns:{...s.turns,[d.id]:d.originTurn},report:null});}return {...next,drag:null,outcome:'bounce'};}
export function step(m,e){const s=m.session.state;
 if(e.type==='begin'&&B.IDS.includes(e.id)&&!m.drag)return {...m,drag:{id:e.id,origin:s.poses[e.id]?{...s.poses[e.id]}:null,originTurn:s.turns[e.id],pose:null,turned:false},outcome:null};
 if(e.type==='move'&&m.drag){const pose=e.pose&&[e.pose.x,e.pose.y,e.pose.z].every(Number.isFinite)?{...e.pose}:null;
  // The captured cell sticks until the finger pulls well past it: no flicker.
  const cell=pose?magneticCell(pose,m.drag.cell):null;
  return {...m,drag:{...m.drag,pose,cell}};}
 if(e.type==='turn'){
  const id=m.drag?.id??e.id;if(!B.IDS.includes(id))return m;const r=orientation(id,s.turns[id],e.axis,e.direction??1);if(r===s.turns[id])return m;
  if(!m.drag&&s.poses[id]&&!B.fits(s,id,s.poses[id],r))return {...m,outcome:'blocked-turn'};
  const poses={...s.poses};if(m.drag)delete poses[id];const next=commit(m,{...s,poses,turns:{...s.turns,[id]:r},report:null});
  return {...next,drag:m.drag?{...m.drag,turned:true}:null,outcome:'turned'};
 }
 if(e.type==='cancel')return recover(m);
 if(e.type==='release'&&m.drag){const d=m.drag;
  if(e.toDrawer){const poses={...s.poses};delete poses[d.id];
   // A placed piece turned during this drag was already detached by that turn, so
   // the shelf return must still record its own step: undo peels the rotation off
   // first, exactly like the invalid-release recovery below.
   const next=(s.poses[d.id]||(d.origin&&d.turned))?commit(m,{...s,poses,report:null}):m;
   return {...next,drag:null,collapsed:false,outcome:'returned'};}
  const cp=candidate(m);if(cp&&cp.valid){const next=action(m,{type:'place',id:d.id,...cp.cell});
   // The reducer can still refuse (e.g. dropped back on the same cell); trust
   // the resulting state, not the candidate, before reporting a placement.
   const landed=!!next.session.state.poses[d.id]&&JSON.stringify(next.session.state.poses[d.id])===JSON.stringify(cp.cell);
   if(!landed)return {...next,drag:null,outcome:null};
   return {...next,drag:null,collapsed:true,outcome:'placed'};}
  return recover(m);
 }
 // The section slider only chooses what you look at. Where a held piece will
 // land is a separate choice, so a piece can be inspected on one layer and
 // still be placed on the other.
 if(e.type==='mode'&&['overall','lower','upper'].includes(e.value))return {...m,mode:e.value};
 if(e.type==='place'&&[0,1].includes(e.value))return action(m,{type:'layer',value:e.value});
 if(e.type==='orbit'){return action(m,{type:'orbit'});}
 if(e.type==='tilt'){return action(m,{type:'tilt',delta:e.delta});}
 if(e.type==='cam'){const v=((Math.round(e.view)%4)+4)%4;if(!Number.isInteger(v))return m;const el=e.elev===undefined?undefined:Math.max(-1,Math.min(1,e.elev));return action(m,{type:'cam',view:v,elev:el});}
 if(m.drag)return m;
 if(e.type==='hint'){
  // Second press on the same target: put the piece where the ghost is — but
  // the board may have changed since the ghost was staged, so re-validate.
  // A stale ghost falls through and a fresh hint is computed instead.
  const staged=m.hint;
  if(staged&&staged.stage==='guide'&&staged.id&&!s.poses[staged.id]&&B.fits(s,staged.id,staged.cell,staged.turn)){
   const next=commit(m,{...s,poses:{...s.poses,[staged.id]:{...staged.cell}},turns:{...s.turns,[staged.id]:staged.turn},report:null});
   return {...next,hint:null,outcome:'hint'};}
  const h=hint(m);
  if(!h)return {...m,hint:null,outcome:'hint'};
  if(!h.id)return {...m,hint:{...h,stage:'guide'},outcome:'hint'};
  // A piece already in the wrong place is moved now; then guide the next one.
  if(h.fix){
   const fixed=h.fix==='return'
    ?commit(m,{...s,poses:Object.fromEntries(Object.entries(s.poses).filter(([id])=>id!==h.id)),report:null})
    :commit(m,{...s,poses:{...s.poses,[h.id]:{...h.cell}},turns:{...s.turns,[h.id]:h.turn},report:null});
   const nxt=hint(fixed);
   return {...fixed,hint:nxt&&nxt.id?{...nxt,stage:'guide',text:h.text+' '+nxt.text}:null,outcome:'hint'};}
  // Turn the piece to the orientation it needs, so the target shape is visible.
  let next=m;
  if(s.turns[h.id]!==h.turn)next=commit(m,{...s,turns:{...s.turns,[h.id]:h.turn},report:null});
  return {...next,hint:{...h,stage:'guide'},outcome:'hint'};}
 if(e.type==='undo')return {...m,session:undoSession(m.session),collapsed:false,outcome:null,hint:null};
 if(e.type==='reset')return {...create(),hint:null};
 if(e.type==='trial'){if(s.report&&JSON.stringify(s.report)===JSON.stringify(B.inspect(s)))return {...m,hint:null};return {...action(m,{type:'trial'}),hint:null};}
 return m;
}
export function validState(s){try{if(!s||!s.poses||!s.turns||![0,1].includes(s.layer)||!Number.isInteger(s.view)||s.view<0||s.view>3)return false;if(s.elev!==undefined&&(!Number.isInteger(s.elev)||s.elev<-1||s.elev>1))return false;if(Object.keys(s.poses).some(id=>!B.IDS.includes(id))||Object.keys(s.turns).length!==3)return false;if(!B.IDS.every(id=>Number.isInteger(s.turns[id])&&B.ORIENTATIONS[id][s.turns[id]]&&(!s.poses[id]||B.fits(s,id,s.poses[id]))))return false;return s.report===null||JSON.stringify(s.report)===JSON.stringify(B.inspect(s));}catch{return false;}}
export function encode(m){return JSON.stringify({version:2,session:m.session,mode:m.mode,collapsed:m.collapsed,sound:m.sound!==false});}
export function decode(raw){if(raw===null)return create();const o=JSON.parse(raw),s=o?.session;
 // A v1 save may omit `selected` entirely: JSON.stringify drops an undefined
 // selection, and the field is UI-only state discarded by this migration anyway.
 // Only a present name that is not a real piece means the save is damaged.
 if(![1,2].includes(o.version)||!s||!validState(s.state)||!Array.isArray(s.history)||!s.history.every(validState)||!Number.isSafeInteger(s.moves)||s.moves!==s.history.length+(s.dropped||0)||(s.dropped!==undefined&&(!Number.isSafeInteger(s.dropped)||s.dropped<0))||!['overall','lower','upper'].includes(o.mode)||(o.version===2&&typeof o.collapsed!=='boolean')||(o.version===1&&o.selected!=null&&!B.IDS.includes(o.selected)))throw Error('Invalid bridge save');const flat=st=>st.elev===undefined?{...st,elev:0}:st;const excess=Math.max(0,s.history.length-HISTORY_MAX);return {...create(),session:{...s,state:flat(s.state),history:s.history.slice(excess).map(flat),...(excess?{dropped:(s.dropped||0)+excess}:{})},mode:o.mode,collapsed:o.version===2?o.collapsed:false,sound:o.sound!==false};}
