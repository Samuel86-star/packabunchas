// Generated from demo/linked-hint.js by build.mjs. Do not edit.
const {snapshot,occupied,key,cabinsFor,validCabinState,validLayout,cabinTurnStatus,turnCabin,holdCabin,move,solve,complete,orient}=require('./core.js');

// Search every heavy partner jointly: loading one must not strand another.
// Ordinary crew may return to the tray; replay the path on the full board below.
const goals=new WeakMap();
const same=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.r===b?.r;
const hintPosition=a=>JSON.stringify([a.cabinTurns,a.heldCabin,a.placements,a.rotations]);
const copy=a=>({...snapshot(a),history:[],moves:0,hint:null});
function applyLinkedStep(level,a,step){
 if(['turn','hold'].includes(step.type)&&!Number.isInteger(step.index))return false;
 if(step.type==='turn')return turnCabin(level,a,step.index);
 if(step.type==='hold')return holdCabin(level,a,step.index);
 if(step.type==='place')return !!step.pose&&move(level,a,step.id,step.pose);
 if(step.type==='remove')return move(level,a,step.id,null);
 return false;
}
function mechanismPath(level,a,limit){
 const heavy=level.pieces.filter(p=>p.heavy),start=copy(a);
 start.placements=Object.fromEntries(Object.entries(start.placements).filter(([id])=>level.pieces.some(p=>p.id===id&&(p.locked||p.heavy))));
 // Symmetric shapes have equivalent orientations; keep the actual pose in the
 // queued state so the returned steps still obey the heavy-rotation contract.
 const forms=Object.fromEntries(heavy.map(p=>{const keys=Array.from({length:4},(_,r)=>orient(p.cells,r).map(key).sort().join(';'));return [p.id,keys.map(k=>keys.indexOf(k))];}));
 const signature=s=>JSON.stringify([s.cabinTurns,s.heldCabin,heavy.map(p=>[forms[p.id][s.rotations[p.id]],s.placements[p.id]&&[s.placements[p.id].x,s.placements[p.id].y]])]);
 const queue=[{a:start,parent:-1,step:null}],seen=new Set([signature(start)]),cache=goals.get(level)??new Map();goals.set(level,cache);
 for(let n=0;n<queue.length&&n<limit;n++){
  const state=queue[n].a;
  if(heavy.every(p=>state.placements[p.id])){
   const goalKey=JSON.stringify([state.cabinTurns,heavy.map(p=>state.placements[p.id])]);
   let result=cache.get(goalKey);
   if(!result){result=solve(level,state.placements);if(result.status!=='timeout')cache.set(goalKey,result);}
   if(result.status==='solved'){
    const steps=[];for(let i=n;queue[i].parent>=0;i=queue[i].parent)steps.unshift(queue[i].step);
    return {status:'ready',steps,solution:result.solution,nodes:n+1};
   }
  }
  const add=step=>{
   const next=copy(state);if(!applyLinkedStep(level,next,step))return;
   const k=signature(next);if(seen.has(k))return;seen.add(k);queue.push({a:next,parent:n,step});
  };
  for(let i=0;i<cabinsFor(level).length;i++)add({type:'turn',index:i});
  if(level.clutch)for(let i=0;i<cabinsFor(level).length;i++)add({type:'hold',index:i});
  for(const p of heavy){
   for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)add({type:'place',id:p.id,pose:{x,y,r:state.rotations[p.id]}});
   if(state.placements[p.id])add({type:'remove',id:p.id});
  }
 }
 return {status:queue.length>limit?'timeout':'unavailable'};
}
function blockers(level,a,id,pose){
 const target=new Set(occupied(level.pieces.find(p=>p.id===id),pose).map(key));
 return level.pieces.filter(p=>p.id!==id&&a.placements[p.id]&&occupied(p,a.placements[p.id]).some(c=>target.has(key(c)))).map(p=>p.id);
}
function closestFinish(level,a,fallback){
 const normal=level.pieces.filter(p=>!p.locked&&!p.heavy&&a.placements[p.id]).map(p=>p.id);
 for(let count=0;count<=normal.length;count++)for(let mask=0;mask<1<<normal.length;mask++){
  const removed=normal.filter((_,i)=>mask&(1<<i));if(removed.length!==count)continue;
  const fixed=Object.fromEntries(Object.entries(a.placements).filter(([id])=>!removed.includes(id))),result=solve(level,fixed);
  if(result.status==='solved')return result.solution;
 }
 return fallback;
}
function planLinked(level,a,{limit=6000}={}){
 if(!validLayout(level,a.placements)||!validCabinState(level,a))return {status:'invalid'};
 if(complete(level,a.placements))return {status:'complete',steps:[]};
 const route=mechanismPath(level,a,limit);if(route.status!=='ready')return route;
 const real=copy(a),steps=[];
 const commit=step=>{if(!applyLinkedStep(level,real,step))throw Error('Invalid linked hint step');real.history=[];steps.push(step);};
 const clear=ids=>{for(const id of ids){if(level.pieces.find(p=>p.id===id).locked)throw Error('Hint tried to remove resident crew');commit({type:'remove',id});}};
 for(const step of route.steps){
  if(step.type==='turn')clear(cabinTurnStatus(level,real,step.index).blocked);
  if(step.type==='place')clear(blockers(level,real,step.id,step.pose));
  commit(step);
 }
 const solution=closestFinish(level,real,route.solution);
 for(const p of level.pieces)if(real.placements[p.id]&&!same(real.placements[p.id],solution[p.id])){
  if(p.locked||p.heavy)throw Error('Hint changed a mechanical goal');commit({type:'remove',id:p.id});
 }
 for(const p of level.pieces)if(!real.placements[p.id])commit({type:'place',id:p.id,pose:solution[p.id]});
 if(!complete(level,real.placements))throw Error('Incomplete linked hint path');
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
function nextLinkedHint(level,a,options){
 const plan=planLinked(level,a,options);if(plan.status!=='ready')return plan;
 const step=plan.steps[0];return {status:'ready',...step,...describeLinkedHint(level,a,step),position:hintPosition(a)};
}
function restoreLinkedHint(level,a,h){
 if(h?.status!=='ready'||h.position!==hintPosition(a))return null;
 const step=['turn','hold'].includes(h.type)?{type:h.type,index:h.index}:['place','remove'].includes(h.type)?{type:h.type,id:h.id,...(h.type==='place'?{pose:h.pose}:{})}:null;
 if(!step||!applyLinkedStep(level,copy(a),step))return null;
 return {status:'ready',...step,...describeLinkedHint(level,a,step),position:h.position};
}

module.exports={hintPosition,applyLinkedStep,planLinked,describeLinkedHint,nextLinkedHint,restoreLinkedHint};
