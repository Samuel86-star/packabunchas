const FAILURE_LIMIT=5;
const ACTIVE_LIMIT=8*60_000;
const INTERVAL_LIMIT=30_000;
const idsOf=poses=>Object.keys(poses).sort();
const samePose=(a,b)=>a?.x===b?.x&&a?.y===b?.y&&a?.r===b?.r;
const place=(id,{x,y})=>({type:'place',id,x,y});
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));

export function hintPositionKey(state){
 return JSON.stringify(Object.keys(state.turns).sort().map(id=>[id,state.turns[id],state.poses[id]?.x,state.poses[id]?.y]));
}

function signalLayoutKey(game,state,relative=true){
 const ids=idsOf(state.poses);
 if(!ids.length)return '[]';
 const left=relative?BigInt(Math.min(...ids.map(id=>state.poses[id].x))):0n;
 const top=relative?BigInt(Math.min(...ids.map(id=>state.poses[id].y))):0n;
 return JSON.stringify(ids.map(id=>{
  const {x,y,r}=state.poses[id];
  const visible=game.shape(id,r).sort((a,b)=>a.y-b.y||a.x-b.x).map(cell=>[cell.x,cell.y,cell.v]);
  return [id,String(BigInt(x)-left),String(BigInt(y)-top),visible];
 }));
}

const emptyProgress=()=>({layouts:[],failures:[],activeMs:0,notified:false});
export const hasSignalPity=progress=>!!progress&&(progress.failures.length>=FAILURE_LIMIT||progress.activeMs>=ACTIVE_LIMIT);

export function trackSignalHint(game,before,next,type,elapsed){
 const editing=['place','rotate','return','undo'].includes(type);
 const edited=editing&&signalLayoutKey(game,next.state,false)!==signalLayoutKey(game,before.state,false);
 const failed=type==='read'&&next.state.report?.count===7&&!next.state.report.ok;
 if(!edited&&!failed)return {session:next,edited:false};
 const progress={...(next.signalHint??emptyProgress())};
 if(edited){
  progress.activeMs=Math.min(ACTIVE_LIMIT,progress.activeMs+Math.min(INTERVAL_LIMIT,Math.max(0,elapsed)));
  if(progress.layouts.length<2){
   const layout=signalLayoutKey(game,next.state);
   if(!progress.layouts.includes(layout)&&layout!==signalLayoutKey(game,game.create()))progress.layouts=[...progress.layouts,layout];
  }
 }
 if(failed&&progress.failures.length<FAILURE_LIMIT){
  const key=signalLayoutKey(game,next.state);
  if(!progress.failures.includes(key))progress.failures=[...progress.failures,key];
 }
 return {session:{...next,signalHint:progress},edited};
}

export function canPrepareSignalHint(game,session){
 const {state,signalHint}=session;
 const report=state.report??game.inspect(state);
 return !!(hasSignalPity(signalHint)||signalHint?.layouts.length===2||
  report.count===6&&report.connected&&!report.bad.length||state.report?.count===7&&!state.report.ok);
}

function seamKeys(game,state){
 const report=game.inspect(state);
 return report.edges.filter(edge=>edge.ok).map(({a,b,contacts})=>{
  const index=(id,cell)=>game.cells(state,id).findIndex(p=>p.x===cell.x&&p.y===cell.y);
  return JSON.stringify([a,b,contacts.map(pair=>[index(a,pair.a),index(b,pair.b)]).sort()]);
 });
}

function withPoses(state,poses){
 const turns={...state.turns};
 for(const [id,pose] of Object.entries(poses))turns[id]=pose.r;
 return {...state,poses,turns,report:null};
}

function keepsSeams(game,state,target){
 const kept=new Set(seamKeys(game,withPoses(state,target)));
 return seamKeys(game,state).every(seam=>kept.has(seam));
}

function pathTo(game,source,target){
 let state=source;
 const actions=[];
 function apply(action){
  const next=game.reduce(state,action).state;
  if(next===state)return false;
  state=next;
  actions.push(action);
  return true;
 }
 for(const id of idsOf(state.poses))if(!target[id])apply({type:'return',id});
 const ids=idsOf(target);
 while(true){
  const pending=ids.filter(id=>!samePose(state.poses[id],target[id]));
  if(!pending.length)return game.inspect(state).ok?actions:null;
  let progressed=false;
  for(const id of pending){
   const pose=target[id];
   if(!game.fits(state,id,pose))continue;
   if(state.turns[id]!==pose.r){
    if(!apply({type:'rotate',id}))continue;
   }else if(!apply(place(id,pose)))continue;
   progressed=true;
   break;
  }
  if(progressed)continue;
  const blocked=pending.find(id=>state.poses[id]);
  if(!blocked||!apply({type:'return',id:blocked}))return null;
 }
}

function receiptFor(game,state,target){
 if(!keepsSeams(game,state,target))return null;
 const path=pathTo(game,state,target);
 if(!path?.length)return null;
 const action=path[0],after=game.reduce(state,action).state;
 const returns=path.filter(step=>step.type==='return').length;
 const reworked=new Set(path.filter(step=>state.poses[step.id]).map(step=>step.id)).size;
 return {receipt:{action,after:{pose:after.poses[action.id]??null,turn:after.turns[action.id]},target},
  cost:returns*1000+reworked*100+path.length};
}

function matchesStep(state,{action,after}){
 return state.turns[action.id]===after.turn&&samePose(state.poses[action.id],after.pose);
}

export function signalReceiptStatus(game,state,receipt){
 if(matchesStep(state,receipt))return 'done';
 const next=game.reduce(state,receipt.action).state;
 if(next===state||!matchesStep(next,receipt)||!keepsSeams(game,state,receipt.target))return 'used';
 return pathTo(game,next,receipt.target)?'replay':'used';
}

function rotatePoint(x,y,turn){
 return [[x,y],[-y,x],[-x,-y],[y,-x]][turn];
}

function* authoredTargets(game,state){
 const initial=game.create();
 const replays=[game.level.witness,...game.level.counterexamples.map(example=>[...example.actions,...example.recovery])];
 for(const replay of replays){
  const end=replay.reduce((board,action)=>game.reduce(board,action).state,initial);
  if(!game.inspect(end).ok)continue;
  if(!Object.keys(state.poses).length){yield end.poses;continue;}
  for(const anchor of idsOf(state.poses)){
   if(!end.poses[anchor])continue;
   const here=state.poses[anchor],there=end.poses[anchor];
   const turn=(here.r-there.r+4)%4;
   const rotated=Object.fromEntries(idsOf(end.poses).map(id=>{
    const cells=game.cells(end,id).map(cell=>rotatePoint(cell.x,cell.y,turn));
    return [id,{x:Math.min(...cells.map(p=>p[0])),y:Math.min(...cells.map(p=>p[1])),r:(end.poses[id].r+turn)%4}];
   }));
   const dx=here.x-rotated[anchor].x,dy=here.y-rotated[anchor].y;
   yield Object.fromEntries(Object.entries(rotated).map(([id,pose])=>[id,{...pose,x:pose.x+dx,y:pose.y+dy}]));
  }
 }
}

function searchSeeds(game,state){
 const ids=idsOf(state.poses),seeds=new Map();
 const edges=game.inspect(state).edges.filter(edge=>edge.ok);
 for(const omitted of [null,...ids]){
  const remaining=new Set(ids.filter(id=>id!==omitted));
  while(remaining.size){
   const group=new Set([remaining.values().next().value]);
   for(const id of group)for(const edge of edges){
    if(edge.a===id&&remaining.has(edge.b))group.add(edge.b);
    if(edge.b===id&&remaining.has(edge.a))group.add(edge.a);
   }
   for(const id of group)remaining.delete(id);
   if(group.size>7)continue;
   const key=[...group].sort().join(',');
   if(seeds.has(key))continue;
   const seed=withPoses(state,Object.fromEntries([...group].map(id=>[id,state.poses[id]])));
   if(!game.inspect(seed).bad.length)seeds.set(key,seed);
  }
 }
 return [...seeds.values()].sort((a,b)=>Object.keys(b.poses).length-Object.keys(a.poses).length);
}

export async function findSignalHint(game,state,{signal,budgetMs=500}={}){
 const deadline=performance.now()+budgetMs;
 let slice=performance.now();
 const status=()=>signal?.aborted?'stale':performance.now()>=deadline?'timeout':null;
 const checkpoint=async()=>{
  if(performance.now()-slice>=8){await wait();slice=performance.now();}
  return status();
 };
 await wait();
 if(status())return {status:status()};
 const current=game.inspect(state);
 if(current.ok)return {status:'read'};
 if(new Set(current.edges.filter(edge=>edge.ok).flatMap(({a,b})=>[a,b])).size>7)return {status:'relation'};
 let best=null,bestCost=Infinity;
 const consider=target=>{
  const candidate=receiptFor(game,state,target);
  if(candidate&&candidate.cost<bestCost){best=candidate.receipt;bestCost=candidate.cost;}
 };
 for(const target of authoredTargets(game,state)){
  if(await checkpoint())return {status:status()};
  consider(target);
  if(bestCost===1)break;
 }
 if(best&&!status())return {status:'available',receipt:best};
 const seen=new Set();
 for(const seed of searchSeeds(game,state)){
  const pending=[seed];
  while(pending.length){
   if(await checkpoint())return {status:status()};
   const next=pending.pop(),key=hintPositionKey(next);
   if(seen.has(key))continue;
   seen.add(key);
   if(Object.keys(next.poses).length===7){
    consider(next.poses);
    if(best&&!status())return {status:'available',receipt:best};
    continue;
   }
   const extensions=game.extensions(next);
   for(const {id,...pose} of extensions.reverse())pending.push(withPoses(next,{...next.poses,[id]:pose}));
  }
 }
 return status()?{status:status()}:best?{status:'available',receipt:best}:{status:'relation'};
}

const record=value=>value&&typeof value==='object'&&!Array.isArray(value);
const turn=value=>Number.isInteger(value)&&value>=0&&value<4;
const coordinate=value=>Number.isSafeInteger(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER-4;
const pose=value=>record(value)&&coordinate(value.x)&&coordinate(value.y)&&turn(value.r);
const keys=(value,max)=>Array.isArray(value)&&value.length<=max&&new Set(value).size===value.length&&value.every(key=>typeof key==='string'&&key.length<=3000);

export function validSignalHint(game,value,assisted){
 if(!record(value)||!keys(value.layouts,2)||!keys(value.failures,FAILURE_LIMIT)||
    !Number.isFinite(value.activeMs)||value.activeMs<0||value.activeMs>ACTIVE_LIMIT||typeof value.notified!=='boolean'||
    value.notified&&!hasSignalPity(value))return false;
 if(!Object.hasOwn(value,'receipt'))return true;
 const {action,after,target}=value.receipt??{};
 if(!assisted||!record(action)||!Object.hasOwn(game.level.deck,action.id)||!record(after)||!turn(after.turn)||
    !record(target)||Object.keys(target).length!==7||Object.entries(target).some(([id,p])=>!Object.hasOwn(game.level.deck,id)||!pose(p)))return false;
 if(!['place','rotate','return'].includes(action.type))return false;
 if(after.pose!==null&&(!pose(after.pose)||after.pose.r!==after.turn))return false;
 if(action.type==='place'&&(!after.pose||after.pose.x!==action.x||after.pose.y!==action.y))return false;
 if(action.type==='return'&&after.pose!==null)return false;
 return game.inspect(withPoses(game.create(),target)).ok;
}

export function signalStepText({action}){
 if(action.type==='rotate')return `把 ${action.id} 卡顺时针转一次。`;
 if(action.type==='return')return `把 ${action.id} 卡收回待选区。`;
 return `把 ${action.id} 卡拖到标出的位置。`;
}
