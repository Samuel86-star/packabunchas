// Generated from demo/packing-guidance.js by build.mjs. Do not edit.
const {HINT_SEARCH_MS,snapshot,findHintSteps,validLayout,validCabinState,complete,cabinsFor,cabinTurnStatus,occupied,move,rotate,turnCabin,holdCabin}=require('./core.js');
const {planLinkedSteps}=require('./linked-hint.js');

// Source puzzle identity stays separate from the interleaved route number.
const sourceNumber=level=>Number(String(level.packingSourceId??level.sourceId??level.id).replace(/^P/,''));
const teaching={
  1:['拖放与覆盖','拖伙伴填满船舱；可撤销，也可拖回口袋重排。'],
  2:['伙伴转身','选伙伴再点旋转；可撤销，也可拖回口袋再转。'],
  31:['船舱也会转','固定伙伴不能单独拖动，但随舱转；试转可撤销，观察空缺。'],
  32:['一起随舱走','普通伙伴也随舱移动；转动前，看看伙伴和空缺会去哪。'],
  33:['借舱调头','重型可移动、回袋，不能普通旋转；装进舱里借舱调头。'],
  34:['给装载口让位','先观察装载口；移开可动伙伴，让重型完整进入转舱。'],
  35:['独立双舱','左右舱独立转动；各自比较伙伴和空缺，再安排登船。'],
  36:['反向联动','点侧顺时针，另一侧反向转；两边一起预测，这题没有锁。'],
  37:['留住一侧','锁住一舱，另一舱独立转；固定侧仍允许可动伙伴进出。'],
  41:['双舱复习','两舱反向联动；锁住一侧便可单转，伙伴仍能进出固定侧。'],
};

function packingTeaching(level){
  const id=sourceNumber(level),lesson=teaching[id];
  return {kind:'tutorial',mode:id===41?'review':'first',auto:!!lesson,sourceId:`P${String(id).padStart(2,'0')}`,
    title:lesson?.[0]??'玩法说明',text:lesson?.[1]??(level.clutch?'两舱反向联动；锁住一侧可单转，重型借舱调头。':level.cabin?'舱内伙伴随舱转；跨边界会阻挡，可回袋或撤销重排。':'拖伙伴填满船舱；选中后旋转，可回袋或撤销重排。')};
}

// The first two layers inspect the committed state only. They neither solve a
// board nor disclose a destination; asking never changes assistance or history.
function packingHintLayers(level,attempt){
  const waiting=level.pieces.filter(p=>!attempt.placements[p.id]);
  const filled=level.pieces.reduce((sum,p)=>sum+(attempt.placements[p.id]?occupied(p,attempt.placements[p.id]).length:0),0);
  const cabins=cabinsFor(level),blocked=[...new Set(cabins.flatMap((_,i)=>cabinTurnStatus(level,attempt,i).blocked))];
  const heavy=waiting.filter(p=>p.heavy),held=attempt.heldCabin;
  let observe=`还有${waiting.length}位候船、${level.board.length-filled}格空缺；比较形状与朝向。`;
  let relation='落点放得下，也要给其余伙伴留出相连空位。';
  if(!waiting.length){observe='伙伴都已登船，看看船舱里的完整安排。';relation='全部伙伴合法登船就完成，不需要额外检查或发射。';}
  else if(blocked.length){observe='有伙伴跨在舱边；看看它占住哪两侧。';relation='跨边伙伴挡住转舱；可回袋或撤销重排。';}
  else if(level.clutch&&held!==null&&held!==undefined){observe=`${held?'右':'左'}舱已固定；比较两侧空缺与候船伙伴。`;relation='固定侧仍可进出；另一侧可以单独转动。';}
  else if(heavy.length){observe='有重型伙伴候船；比较朝向与舱内空位。';relation='重型不能单转；完整入舱后借舱调头。';}
  else if(level.gears){observe='比较两舱的伙伴与空缺，预测转后位置。';relation=level.clutch?'点侧顺转、另一侧反转；锁住一侧可单转。':'点侧顺转、另一侧反转；两舱始终联动。';}
  else if(cabins.length){observe='看看舱内空缺与候船伙伴的形状。';relation=cabins.length>1?'两舱独立转动；固定伙伴随所属舱转。':'整舱改变伙伴与空缺；固定伙伴也随舱转。';}
  return [{kind:'hint',layer:'observe',title:'观察',text:observe},{kind:'hint',layer:'relation',title:'关系',text:relation}];
}

// Resume one search across short input-friendly tasks. The total active CPU
// budget is the existing solver ceiling; waiting for the host is bounded too.
// Checkpoints cannot preempt GC or one native primitive, so these are cooperative
// limits, not a hard real-time guarantee. Cancellation releases the iterator.
const PACKING_HINT_SLICE_MS=4;
const PACKING_HINT_ACTIVE_MS=HINT_SEARCH_MS;
const PACKING_HINT_WALL_MS=2000;
const clockNow=()=>globalThis.performance?.now?.()??Date.now();
const yieldToInput=()=>new Promise(resolve=>setTimeout(resolve,0));
const statusResult=status=>({status,text:status==='timeout'?'这次未能及时找到下一步；可以先观察或调整局面。':status==='stale'?'局面已改变，请重新查看提示。':'当前没有可用的一步提示；可以撤销或重新观察。'});
const searchCopy=attempt=>({...snapshot(attempt),history:[],moves:0,hint:null,...(attempt.challenge?{challenge:{...attempt.challenge}}:{})});

function executableStep(level,a,hint){
  if(hint.type==='place'){
    const piece=level.pieces.find(p=>p.id===hint.id);
    if(!piece||piece.locked||!hint.pose)return null;
    if(hint.pose.r!==a.rotations[hint.id]){
      if(piece.heavy)return null;
      // One click rotates only 90 degrees. Do not teleport to a solver pose.
      if(rotate(level,searchCopy(a),hint.id))return {type:'rotate',id:hint.id};
      if(move(level,searchCopy(a),hint.id,null))return {type:'remove',id:hint.id};
      return null;
    }
    return move(level,searchCopy(a),hint.id,hint.pose)?{type:'place',id:hint.id,pose:{...hint.pose}}:null;
  }
  if(hint.type==='remove')return move(level,searchCopy(a),hint.id,null)?{type:'remove',id:hint.id}:null;
  if(hint.type==='turn')return turnCabin(level,searchCopy(a),hint.index)?{type:'turn',index:hint.index}:null;
  if(hint.type==='hold')return holdCabin(level,searchCopy(a),hint.index)?{type:'hold',index:hint.index}:null;
  return null;
}

function describeStep(level,a,step){
  const side=cabinsFor(level).length===1?'船舱':step.index?'右舱':'左舱';
  if(step.type==='place')return {text:'把描边伙伴拖到虚线空位。',target:{type:'placement',id:step.id,pose:{...step.pose}}};
  if(step.type==='rotate')return {text:'选中描边伙伴，点一次旋转。',target:{type:'rotate',id:step.id}};
  if(step.type==='remove')return {text:'把描边伙伴拖回口袋，先腾出空间。',target:{type:'return',id:step.id}};
  if(step.type==='turn')return {text:`按住${side}转钮预览，在按钮内松手转一次。`,target:{type:'cabin',index:step.index}};
  return {text:a.heldCabin===step.index?`点${side}锁扣，解除固定。`:`点${side}锁扣，${a.heldCabin===null?'固定这一侧':'换成这一侧固定'}。`,target:{type:'lock',index:step.index}};
}

const requestPackingStep=async(level,attempt,{isCurrent=()=>true,yieldTask=yieldToInput,now=clockNow,budgetMs=PACKING_HINT_ACTIVE_MS,sliceMs=PACKING_HINT_SLICE_MS,wallMs=PACKING_HINT_WALL_MS,budget=150000,limit=6000}={})=>{
  if(!isCurrent())return statusResult('stale');
  // Copy only rule state. Undo returning to identical geometry must still cancel
  // the earlier request through its revision/token, never through a layout hash.
  const started=now(),state=searchCopy(attempt);
  const capped=(value,max)=>Number.isFinite(value)?Math.min(max,Math.max(0,value)):max;
  const duration=capped(budgetMs,PACKING_HINT_ACTIVE_MS),slice=capped(sliceMs,PACKING_HINT_SLICE_MS),wall=capped(wallMs,PACKING_HINT_WALL_MS);
  await yieldTask();
  if(!isCurrent())return statusResult('stale');
  if(!duration||!slice||!wall||now()-started>=wall)return statusResult('timeout');
  let sliceStart=now(),active=0,search;
  try{
    if(!validLayout(level,state.placements)||!validCabinState(level,state)||level.pieces.some(p=>!Number.isInteger(state.rotations[p.id])||state.rotations[p.id]<0||state.rotations[p.id]>3))return statusResult('unavailable');
    if(complete(level,state.placements))return {status:'unavailable',text:'大家已经合法登船，不需要下一步提示。'};
    const linked=cabinsFor(level).length>0;
    // The scheduler owns elapsed time across yields. The synchronous API still
    // owns its original absolute deadline; both use exactly the same search.
    search=linked?planLinkedSteps(level,state,{deadline:0,limit}):findHintSteps(level,state.placements,{deadline:0,budget});
    for(;;){
      const tick=now(),elapsed=tick-sliceStart;
      if(!isCurrent())return statusResult('stale');
      if(active+elapsed>=duration||tick-started>=wall)return statusResult('timeout');
      if(elapsed>=slice){
        active+=elapsed;
        await yieldTask();
        if(!isCurrent())return statusResult('stale');
        sliceStart=now();
        continue;
      }
      const result=search.next();
      if(!result.done)continue;
      const hint=linked&&result.value.status==='ready'?{status:'ready',...result.value.steps[0]}:result.value;
      if(hint.status!=='ready')return statusResult(hint.status==='timeout'?'timeout':'unavailable');
      const step=executableStep(level,state,hint),finished=now();
      if(!isCurrent())return statusResult('stale');
      if(active+finished-sliceStart>=duration||finished-started>=wall)return statusResult('timeout');
      return step?{status:'ready',step,...describeStep(level,state,step)}:statusResult('unavailable');
    }
  }finally{search?.return();}
};

module.exports={packingTeaching,packingHintLayers,PACKING_HINT_SLICE_MS,PACKING_HINT_ACTIVE_MS,PACKING_HINT_WALL_MS,requestPackingStep};
