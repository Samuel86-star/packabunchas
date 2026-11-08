// Generated from demo/linked-hint.js by build.mjs. Do not edit.
const {HINT_SEARCH_MS,snapshot,occupied,key,cabinsFor,validCabinState,validSeatGoals,validLayout,validPlacement,busyCells,cabinTurnStatus,turnCabin,holdCabin,move,solve,complete,orient}=require('./core.js');

// Search every heavy partner jointly: loading one must not strand another.
// Ordinary crew may return to the tray; replay the path on the full board below.
const goals=new WeakMap();
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.r===b?.r;
// One cooperative time budget covers mechanism search, packing and replay.
// Checks cannot preempt a JS primitive, GC or host scheduling; no hard frame
// latency is promised. Expiry offers no hint and never consumes assistance.
const SEARCH_MS=HINT_SEARCH_MS;
const hintPosition=a=>JSON.stringify([a.cabinTurns,a.heldCabin,a.placements,a.rotations]);
// A search copy. The attempt only holds plain poses, so an explicit clone is
// both faster and clearer than structuredClone on the hot path.
const copy=a=>{
  const placements={};
  for(const [id,pose] of Object.entries(a.placements))placements[id]={x:pose.x,y:pose.y,r:pose.r};
  return {placements,rotations:{...a.rotations},...(a.cabinTurns===undefined?{}:{cabinTurns:[...a.cabinTurns],heldCabin:a.heldCabin}),history:[],moves:0,hint:null};
};
function applyLinkedStep(level,a,step){
 if(['turn','hold'].includes(step.type)&&!Number.isInteger(step.index))return false;
 if(step.type==='turn')return turnCabin(level,a,step.index);
 if(step.type==='hold')return holdCabin(level,a,step.index);
 if(step.type==='place')return !!step.pose&&move(level,a,step.id,step.pose);
 if(step.type==='remove')return move(level,a,step.id,null);
 return false;
}
function mechanismPath(level,a,limit,deadline,now,expired){
 if(expired())return {status:'timeout'};
 const heavy=level.pieces.filter(p=>p.heavy),start=copy(a);
 start.placements=Object.fromEntries(Object.entries(start.placements).filter(([id])=>level.pieces.some(p=>p.id===id&&(p.locked||p.heavy))));
 // Symmetric shapes have equivalent orientations; keep the actual pose in the
 // queued state so the returned steps still obey the heavy-rotation contract.
 const forms=Object.fromEntries(heavy.map(p=>{const keys=Array.from({length:4},(_,r)=>orient(p.cells,r).map(key).sort().join(';'));return [p.id,keys.map(k=>keys.indexOf(k))];}));
 // A compact text key replaces a JSON signature. The search asks for this key
 // once per candidate, and JSON.stringify alone cost more than the search.
 // `id`/`pose` describe one candidate that has not been copied into a state yet.
 const keyOf=(s,id,pose)=>{
  let out=(s.cabinTurns?s.cabinTurns.join(''):'-')+'/'+String(s.heldCabin)+'/';
  for(const p of heavy){
   const pl=p.id===id?pose:s.placements[p.id];
   out+=forms[p.id][s.rotations[p.id]]+':'+(pl?pl.x+','+pl.y:'-')+';';
  }
  return out;
 };
 const signature=s=>keyOf(s,null,null);
 const queue=[{a:start,parent:-1,step:null}],seen=new Set([signature(start)]),cache=goals.get(level)??new Map();goals.set(level,cache);
 for(let n=0;n<queue.length&&n<limit;n++){
  if(expired())return {status:'timeout'};
  const state=queue[n].a;
  if(heavy.every(p=>state.placements[p.id])){
   const goalKey=JSON.stringify([state.cabinTurns,heavy.map(p=>state.placements[p.id])]);
   let result=cache.get(goalKey);
   if(!result){result=solve(level,state.placements,150000,{deadline,now});if(result.status!=='timeout')cache.set(goalKey,result);}
   if(expired()||result.status==='timeout')return {status:'timeout'};
   if(result.status==='solved'){
    const steps=[];for(let i=n;queue[i].parent>=0;i=queue[i].parent){if(expired())return {status:'timeout'};steps.unshift(queue[i].step);}
    return {status:'ready',steps,solution:result.solution,nodes:n+1};
   }
  }
  const add=step=>{
   const next=copy(state);if(!applyLinkedStep(level,next,step))return;
   const k=signature(next);if(seen.has(k))return;seen.add(k);queue.push({a:next,parent:n,step});
  };
  for(let i=0;i<cabinsFor(level).length;i++){if(expired())return {status:'timeout'};add({type:'turn',index:i});}
  if(level.clutch)for(let i=0;i<cabinsFor(level).length;i++){if(expired())return {status:'timeout'};add({type:'hold',index:i});}
  for(const p of heavy){
   if(p.locked)continue;
   // Every candidate of this state shares one busy-cell set, and a candidate
   // that repeats the current pose is a self loop. Both were rebuilt for every
   // pose before, which made the search quadratic in board size.
   const busy=busyCells(level,state.placements,p.id),current=state.placements[p.id],r=state.rotations[p.id];
   for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
    if(expired())return {status:'timeout'};
    if(current&&current.x===x&&current.y===y&&current.r===r)continue;
    const pose={x,y,r};
    if(!validPlacement(level,state.placements,p.id,pose,busy))continue;
    const k=keyOf(state,p.id,pose);
    if(seen.has(k))continue;
    const next=copy(state);next.placements[p.id]={x,y,r};next.rotations[p.id]=r;
    seen.add(k);queue.push({a:next,parent:n,step:{type:'place',id:p.id,pose:{x,y,r}}});
   }
   if(current)add({type:'remove',id:p.id});
  }
 }
 return {status:expired()||queue.length>limit?'timeout':'unavailable'};
}
function blockers(level,a,id,pose){
 const target=new Set(occupied(level.pieces.find(p=>p.id===id),pose).map(key));
 return level.pieces.filter(p=>p.id!==id&&a.placements[p.id]&&occupied(p,a.placements[p.id]).some(c=>target.has(key(c)))).map(p=>p.id);
}
function closestFinish(level,a,fallback,deadline,now,expired){
 const normal=level.pieces.filter(p=>!p.locked&&!p.heavy&&a.placements[p.id]).map(p=>p.id);
 for(let count=0;count<=normal.length;count++)for(let mask=0;mask<1<<normal.length;mask++){
  if(expired())return null;
  const removed=normal.filter((_,i)=>mask&(1<<i));if(removed.length!==count)continue;
  const fixed=Object.fromEntries(Object.entries(a.placements).filter(([id])=>!removed.includes(id))),result=solve(level,fixed,150000,{deadline,now});
  if(expired()||result.status==='timeout')return null;
  if(result.status==='solved')return result.solution;
 }
 return fallback;
}
function planLinked(level,a,{limit=6000,now=Date.now,deadline=now()+SEARCH_MS}={}){
 const expired=()=>!!deadline&&now()>=deadline;
 if(expired())return {status:'timeout'};
 if(!validSeatGoals(level)||!validLayout(level,a.placements)||!validCabinState(level,a))return {status:'invalid'};
 const done=complete(level,a.placements);if(expired())return {status:'timeout'};
 if(done)return {status:'complete',steps:[]};
 const route=mechanismPath(level,a,limit,deadline,now,expired);if(route.status!=='ready')return route;
 const real=copy(a),steps=[];
 const commit=step=>{if(!applyLinkedStep(level,real,step))throw Error('Invalid linked hint step');real.history=[];steps.push(step);};
 const clear=ids=>{for(const id of ids){if(level.pieces.find(p=>p.id===id).locked)throw Error('Hint tried to remove resident crew');commit({type:'remove',id});}};
 for(const step of route.steps){
  if(expired())return {status:'timeout'};
  if(step.type==='turn')clear(cabinTurnStatus(level,real,step.index).blocked);
  if(step.type==='place')clear(blockers(level,real,step.id,step.pose));
  commit(step);
 }
 const solution=closestFinish(level,real,route.solution,deadline,now,expired);
 if(!solution||expired())return {status:'timeout'};
 for(const p of level.pieces)if(real.placements[p.id]&&!same(real.placements[p.id],solution[p.id])){
  if(expired())return {status:'timeout'};
  if(p.locked||p.heavy)throw Error('Hint changed a mechanical goal');commit({type:'remove',id:p.id});
 }
 for(const p of level.pieces)if(!real.placements[p.id]){if(expired())return {status:'timeout'};commit({type:'place',id:p.id,pose:solution[p.id]});}
 if(!complete(level,real.placements))throw Error('Incomplete linked hint path');
 if(expired())return {status:'timeout'};
 return {status:'ready',steps,nodes:route.nodes};
}
function describeLinkedHint(level,a,step){
 const side=cabinsFor(level).length===1?'船舱':step.index?'右舱':'左舱';
 const heavy=level.pieces.filter(p=>p.heavy);
 if(step.type==='turn'){
  const riders=heavy.filter(p=>cabinTurnStatus(level,a,step.index).carried.includes(p.id));
  const text=heavy.length>1&&riders.length?`点${side} · ${riders.length===1?'先带一位转':'两位一起转'}`:`${side}转一次`;
  return {text:`下一步：${text}`,button:step.index?'turn-cabin-1':'turn-cabin'};
 }
 if(step.type==='hold'){
  const text=a.heldCabin===step.index?`解锁${side} · 恢复联动`:a.heldCabin!==null?`换${side}固定 · ${step.index?'左':'右'}舱可转`:`固定${side}`;
  return {text:`下一步：${text}`,button:'hold-'+step.index};
 }
 if(step.type==='place'&&heavy.length>1&&heavy.some(p=>p.id===step.id)){
  const piece=level.pieces.find(p=>p.id===step.id),cabins=cabinsFor(level);
  const cabinOf=pose=>pose?cabins.findIndex(cb=>occupied(piece,pose).every(([x,y])=>x>=cb.x&&x<cb.x+cb.size&&y>=cb.y&&y<cb.y+cb.size)):-1;
  const from=cabinOf(a.placements[step.id]),to=cabinOf(step.pose),name=i=>i?'右舱':'左舱';
  if(to>=0){
   const text=from>=0&&from!==to?`换舱：①${name(from)} → ${name(to)}②`:a.placements[step.id]?`拖动① → ${name(to)}②`:`${heavy.some(p=>a.placements[p.id])?'再':'先'}拖①上${name(to)}②`;
   return {text:`下一步：${text}`};
  }
 }
 return {text:step.type==='remove'?'下一步：拖动①伙伴 → ②待命区':'下一步：拖动①伙伴 → ②虚线处'};
}
function nextLinkedHint(level,a,options={}){
 const {now=Date.now,deadline=now()+SEARCH_MS}=options;
 const plan=planLinked(level,a,{...options,now,deadline});if(plan.status!=='ready')return plan;
 const step=plan.steps[0],hint={status:'ready',...step,...describeLinkedHint(level,a,step),position:hintPosition(a)};
 return deadline&&now()>=deadline?{status:'timeout'}:hint;
}
function restoreLinkedHint(level,a,h){
 if(h?.status!=='ready'||h.position!==hintPosition(a))return null;
 const step=['turn','hold'].includes(h.type)?{type:h.type,index:h.index}:['place','remove'].includes(h.type)?{type:h.type,id:h.id,...(h.type==='place'?{pose:h.pose}:{})}:null;
 if(!step||!applyLinkedStep(level,copy(a),step))return null;
 return {status:'ready',...step,...describeLinkedHint(level,a,step),position:h.position};
}

module.exports={SEARCH_MS,hintPosition,applyLinkedStep,planLinked,describeLinkedHint,nextLinkedHint,restoreLinkedHint};
