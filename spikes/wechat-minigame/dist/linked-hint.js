// Generated from demo/linked-hint.js by build.mjs. Do not edit.
const {snapshot,occupied,key,cabinsFor,validCabinState,validLayout,cabinTurnStatus,turnCabin,holdCabin,move,solve,complete}=require('./core.js');

// These six levels have at most one heavy partner. Search the mechanical state.
// Ordinary crew can
// return to the tray; the resulting path is replayed on the FULL board below.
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
 const heavy=level.pieces.find(p=>p.heavy),start=copy(a);
 start.placements=Object.fromEntries(Object.entries(start.placements).filter(([id])=>level.pieces.some(p=>p.id===id&&(p.locked||p.heavy))));
 const signature=s=>JSON.stringify([s.cabinTurns,s.heldCabin,heavy&&s.rotations[heavy.id],heavy&&s.placements[heavy.id]]);
 const queue=[{a:start,parent:-1,step:null}],seen=new Set([signature(start)]),cache=goals.get(level)??new Map();goals.set(level,cache);
 for(let n=0;n<queue.length&&n<limit;n++){
  const state=queue[n].a;
  if(!heavy||state.placements[heavy.id]){
   const goalKey=JSON.stringify([state.cabinTurns,heavy&&state.placements[heavy.id]]);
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
  if(heavy){
   for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)add({type:'place',id:heavy.id,pose:{x,y,r:state.rotations[heavy.id]}});
   if(state.placements[heavy.id])add({type:'remove',id:heavy.id});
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
 if(step.type==='turn')return {text:`下一步：${side}转一次`,button:step.index?'turn-cabin-1':'turn-cabin'};
 if(step.type==='hold')return {text:`下一步：${a.heldCabin===step.index?'解锁': '固定'}${side}`,button:'hold-'+step.index};
 return {text:step.type==='remove'?'下一步：把描边伙伴移回待命区':'下一步：把描边伙伴拖到虚线位置'};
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
