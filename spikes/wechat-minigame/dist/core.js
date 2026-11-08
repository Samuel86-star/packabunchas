// Generated from demo/core.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const key=([x,y])=>`${x},${y}`;
// Oriented shapes never change. Cache them per piece so a hint search and the
// renderer stop allocating the same cells thousands of times per second.
// The cached pairs are frozen so no caller can corrupt the cache, and the outer
// array is copied per call so callers keep the freedom to reorder it.
const orients=new WeakMap();
function orient(cells,r=0){
  let table=orients.get(cells);
  if(!table){table=[];orients.set(cells,table);}
  const k=((r%4)+4)%4;
  let out=table[k];
  if(!out){
    let a=cells.map(p=>[...p]);
    for(let i=0;i<k;i++)a=a.map(([x,y])=>[-y,x]);
    const minX=Math.min(...a.map(p=>p[0])),minY=Math.min(...a.map(p=>p[1]));
    out=Object.freeze(a.map(([x,y])=>Object.freeze([x-minX,y-minY])));
    table[k]=out;
  }
  return out.slice();
}
function occupied(piece,pose){return orient(piece.cells,pose.r).map(([x,y])=>[x+pose.x,y+pose.y]);}
// Poses are plain {x,y,r} records. An explicit clone is ten times cheaper
// than structuredClone, and a hint search clones thousands of boards.
const clonePlacements=placements=>{
  const out={};
  for(const [id,pose] of Object.entries(placements))out[id]={x:pose.x,y:pose.y,r:pose.r};
  return out;
};
// The playable cells never change for a level, and a hint search asks for the
// same board thousands of times. Build the lookup once per level.
const boardSets=new WeakMap();
function boardSet(level){let set=boardSets.get(level);if(!set){set=new Set(level.board.map(key));boardSets.set(level,set);}return set;}
// Cells taken by the other partners of one state. Every candidate placement of
// that state shares it, so a search scans the board once instead of once per
// candidate. `excludeId` is the piece being placed.
function busyCells(level,placements,excludeId){
  const busy=new Set();
  for(const p of level.pieces){if(p.id!==excludeId&&placements[p.id])occupied(p,placements[p.id]).forEach(c=>busy.add(key(c)));}
  return busy;
}
function validPlacement(level,placements,id,pose,busy){
  if(!pose||![pose.x,pose.y,pose.r].every(Number.isInteger)||pose.r<0||pose.r>3)return false;
  const piece=level.pieces.find(p=>p.id===id);if(!piece||'form'in pose)return false;
  const board=boardSet(level),taken=busy??busyCells(level,placements,id);
  return occupied(piece,pose).every(c=>board.has(key(c))&&!taken.has(key(c)));
}
// Snap near a grid boundary to a legal neighbour, never across a whole cell.
// This is input tolerance only: it does not rotate pieces or search for a solution.
function snapPlacement(level,placements,id,anchor){
  const rounded={x:Math.round(anchor.x),y:Math.round(anchor.y),r:anchor.r};
  if(validPlacement(level,placements,id,rounded))return {pose:rounded,valid:true};
  let nearest=null,distance=Infinity;
  for(let y=rounded.y-1;y<=rounded.y+1;y++)for(let x=rounded.x-1;x<=rounded.x+1;x++){
    const dx=Math.abs(x-anchor.x),dy=Math.abs(y-anchor.y),pose={x,y,r:anchor.r};
    if(dx>.65||dy>.65||!validPlacement(level,placements,id,pose))continue;
    const d=dx*dx+dy*dy;if(d<distance){nearest=pose;distance=d;}
  }
  return {pose:nearest??rounded,valid:!!nearest};
}
function validLayout(level,placements){
  if(!placements||typeof placements!=='object'||Array.isArray(placements))return false;
  const ids=Object.keys(placements);
  if(ids.some(id=>!level.pieces.some(piece=>piece.id===id)))return false;
  // One pass instead of one busy set per piece: every partner must sit on the
  // board, and no two may claim the same cell. A hint search validates whole
  // boards thousands of times, and the quadratic form dominated it.
  const board=boardSet(level),owner=new Map();
  for(const id of ids){
    const piece=level.pieces.find(p=>p.id===id),pose=placements[id];
    if(!pose||![pose.x,pose.y,pose.r].every(Number.isInteger)||pose.r<0||pose.r>3||'form'in pose)return false;
    for(const cell of occupied(piece,pose)){
      const k=key(cell);
      if(!board.has(k)||owner.has(k))return false;
      owner.set(k,id);
    }
  }
  return true;
}
// Seats constrain the finished arrangement, never a legal intermediate move.
function validSeatGoals(level){
  if(level.seatGoals===undefined)return true;
  if(!Array.isArray(level.seatGoals)||level.seatGoals.length>1)return false;
  return level.seatGoals.every(goal=>goal&&typeof goal.pieceId==='string'&&
    level.pieces.some(p=>p.id===goal.pieceId&&!p.locked)&&
    Array.isArray(goal.cell)&&goal.cell.length===2&&goal.cell.every(Number.isInteger)&&
    level.board.some(([x,y])=>x===goal.cell[0]&&y===goal.cell[1]));
}
function seatGoalsSatisfied(level,placements){
  if(!validSeatGoals(level))return false;
  return (level.seatGoals??[]).every(goal=>{
    const piece=level.pieces.find(p=>p.id===goal.pieceId),pose=placements?.[goal.pieceId];
    return !!pose&&occupied(piece,pose).some(([x,y])=>x===goal.cell[0]&&y===goal.cell[1]);
  });
}
function complete(level,placements){return level.pieces.every(piece=>placements?.[piece.id])&&validLayout(level,placements)&&seatGoalsSatisfied(level,placements);}
function newAttempt(level){
  if(!validSeatGoals(level))throw new Error('Invalid seat goals');
  return {levelId:level.id,version:level.version,placements:cloneData(level.initialPlacements??{}),rotations:Object.fromEntries(level.pieces.map(p=>[p.id,p.initialRotation])),history:[],assisted:false,hint:null,moves:0,...(level.cabin?{cabinTurns:cabinsFor(level).map(()=>0),heldCabin:level.initialHeldCabin??null}:{}),...(level.challenge?{challenge:{...level.challenge,used:0,elapsedMs:0,started:false}}:{})};
}
function cabinPose(piece,pose,cabin,turns=1){
  let next={...pose};
  for(let i=0;i<turns;i++){
    const cells=occupied(piece,next).map(([x,y])=>[cabin.x+cabin.size-1-(y-cabin.y),cabin.y+x-cabin.x]);
    next={x:Math.min(...cells.map(c=>c[0])),y:Math.min(...cells.map(c=>c[1])),r:(next.r+1)%4};
  }return next;
}
function cabinsFor(level){return level.cabins??(level.cabin?[level.cabin]:[]);}
function validCabinState(level,state){
  const cabins=cabinsFor(level);if(!cabins.length)return true;
  if(!Array.isArray(state.cabinTurns)||state.cabinTurns.length!==cabins.length||state.cabinTurns.some(r=>!Number.isInteger(r)||r<0||r>3))return false;
  if(state.heldCabin!==null&&(!level.clutch||!Number.isInteger(state.heldCabin)||!cabins[state.heldCabin]))return false;
  return level.pieces.filter(p=>p.locked).every(p=>{
    const i=p.cabinIndex??0,expected=cabinPose(p,level.initialPlacements[p.id],cabins[i],state.cabinTurns[i]),actual=state.placements?.[p.id];
    return actual&&actual.x===expected.x&&actual.y===expected.y&&actual.r===expected.r;
  });
}
function cabinTurnStatus(level,a,index=0){
  const cabins=cabinsFor(level),empty={allowed:false,carried:[],blocked:[],groups:[]};
  if(!cabins[index]||!validLayout(level,a.placements)||!validCabinState(level,a)||a.heldCabin===index)return empty;
  const groups=[],blocked=[];
  for(const [i,cabin] of cabins.entries()){
    if(i!==index&&(!level.gears||a.heldCabin===i))continue;
    const inside=([x,y])=>x>=cabin.x&&x<cabin.x+cabin.size&&y>=cabin.y&&y<cabin.y+cabin.size,carried=[];
    for(const p of level.pieces){
      const pose=a.placements[p.id];if(!pose)continue;
      const cells=occupied(p,pose),count=cells.filter(inside).length;
      if(count===cells.length)carried.push(p.id);else if(count)blocked.push(p.id);
    }
    groups.push({index:i,turns:i===index?1:3,carried});
  }
  return {allowed:blocked.length===0,carried:groups.flatMap(g=>g.carried),blocked:[...new Set(blocked)],groups};
}
function turnCabin(level,a,index=0){
  const status=cabinTurnStatus(level,a,index);if(!status.allowed||challengeStatus(level,a)?.failed)return false;
  const next=clonePlacements(a.placements),cabins=cabinsFor(level);
  for(const g of status.groups)for(const id of g.carried)next[id]=cabinPose(level.pieces.find(p=>p.id===id),next[id],cabins[g.index],g.turns);
  if(!validLayout(level,next))return false;
  a.history.push(snapshot(a));if(a.history.length>100)a.history.shift();
  a.placements=next;for(const id of status.carried)a.rotations[id]=next[id].r;
  for(const g of status.groups)a.cabinTurns[g.index]=(a.cabinTurns[g.index]+g.turns)%4;
  a.hint=null;a.moves++;return true;
}
function holdCabin(level,a,index){
  if(!level.clutch||!cabinsFor(level)[index])return false;
  a.history.push(snapshot(a));if(a.history.length>100)a.history.shift();
  a.heldCabin=a.heldCabin===index?null:index;a.moves++;return true;
}
function challengeStatus(level,a){
  const rule=level.challenge,state=a.challenge;if(!rule||!state)return null;
  const remaining=Math.max(0,rule.kind==='time'?rule.limit*1000-state.elapsedMs:rule.limit-state.used);
  return {...rule,remaining,started:state.started,failed:remaining===0&&(rule.kind==='time'||!complete(level,a.placements))};
}
function boardSignature(level,placements){
  return level.pieces.map(p=>p.id+':'+(placements[p.id]?occupied(p,placements[p.id]).map(key).sort().join(';'):'')).join('|');
}
function countBoardChange(level,a,before){
  if(a.challenge?.kind==='moves'&&boardSignature(level,before)!==boardSignature(level,a.placements))a.challenge.used++;
}
function snapshot(attempt){return {placements:clonePlacements(attempt.placements),rotations:{...attempt.rotations},...(attempt.cabinTurns===undefined?{}:{cabinTurns:[...attempt.cabinTurns],heldCabin:attempt.heldCabin})};}
function move(level,a,id,pose){
  if(challengeStatus(level,a)?.failed)return false;
  if(!level.pieces.some(p=>p.id===id&&!p.locked))return false;
  if(pose&&level.pieces.find(p=>p.id===id)?.heavy&&pose.r!==a.rotations[id])return false;
  if(pose!==null&&!validPlacement(level,a.placements,id,pose))return false;
  if(pose===null&&!a.placements[id])return false;
  if(pose&&JSON.stringify(a.placements[id])===JSON.stringify(pose))return false;
  a.history.push(snapshot(a));if(a.history.length>100)a.history.shift();
  if(pose){a.placements[id]={...pose};a.rotations[id]=pose.r;}else delete a.placements[id];
  countBoardChange(level,a,a.history[a.history.length-1].placements);a.moves++;return true;
}
function rotate(level,a,id){
  if(challengeStatus(level,a)?.failed)return false;
  if(!level.pieces.some(p=>p.id===id&&!p.locked&&!p.heavy))return false;
  const r=(a.rotations[id]+1)%4;
  if(a.placements[id])return move(level,a,id,{...a.placements[id],r});
  a.history.push(snapshot(a));if(a.history.length>100)a.history.shift();a.rotations[id]=r;a.moves++;return true;
}
function undo(a,level){
  if(level&&challengeStatus(level,a)?.failed)return false;
  const prev=a.history.pop();if(!prev)return false;const before=a.placements;
  a.placements=prev.placements;a.rotations=prev.rotations;if(prev.cabinTurns!==undefined){a.cabinTurns=prev.cabinTurns;a.heldCabin=prev.heldCabin;}if(level)countBoardChange(level,a,before);a.moves++;return true;
}

// Every legal placement of every piece on this board. The table depends only
// on the level, so a search reuses it instead of re-enumerating the board on
// every call. A hint search asks for it hundreds of times.
const HINT_SEARCH_MS=400;
const candidateTables=new WeakMap();
function candidateTable(level,expired){
  if(expired())return null;
  const cached=candidateTables.get(level);
  if(cached)return cached;
  const board=boardSet(level),candidates={};
  for(const p of level.pieces){
    const seen=new Set();candidates[p.id]=[];
    for(let r=0;r<4;r++){
      const cells=orient(p.cells,r),sig=cells.map(key).sort().join(';');if(seen.has(sig))continue;seen.add(sig);
      for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
        if(expired())return null;
        const cellsAt=cells.map(([cx,cy])=>key([cx+x,cy+y]));
        if(cellsAt.every(c=>board.has(c)))candidates[p.id].push({id:p.id,pose:{x,y,r},cells:cellsAt});
      }
    }
  }
  if(expired())return null;
  candidateTables.set(level,candidates);
  return candidates;
}
// Enumerate actual placements, then branch at the most constrained empty cell.
// A budget exhaustion is distinct from unsolvable; callers must not consume a hint on it.
// Cooperative deadline: checks cover setup, candidate enumeration and branching.
// JS cannot preempt one primitive, GC or host scheduling; this is not a hard
// wall-clock guarantee. deadline=0 explicitly disables the time limit for tools.
function solve(level,fixed={},budget=150000,{deadline=0,now=Date.now}={}){
  const expired=()=>!!deadline&&now()>=deadline;
  if(expired())return {status:'timeout',nodes:0};
  if(!validSeatGoals(level)||!validLayout(level,fixed))return {status:'invalid',nodes:0};
  const board=boardSet(level);let nodes=0,exhausted=false;
  const table=candidateTable(level,expired);
  if(!table)return {status:'timeout',nodes:0};
  const candidates={...table};
  for(const goal of level.seatGoals??[]){
    const cell=key(goal.cell);
    // A fixed partial solution cannot be completed without moving a wrong-seat
    // target. findHint/planLinked will then offer a legal recovery action.
    if(fixed[goal.pieceId]&&!seatGoalsSatisfied(level,fixed))return {status:'unsolvable',nodes:0};
    candidates[goal.pieceId]=table[goal.pieceId].filter(c=>c.cells.includes(cell));
  }
  const busy=new Set();for(const p of level.pieces)if(fixed[p.id])occupied(p,fixed[p.id]).forEach(c=>busy.add(key(c)));
  const remaining=level.pieces.filter(p=>!fixed[p.id]).map(p=>p.id);
  function visit(ids,used,result){
    if(++nodes>budget){exhausted=true;return null;}
    if(expired()){exhausted=true;return null;}
    if(!ids.length)return used.size===board.size?result:null;
    let choices=null;
    for(const cell of board){
      if(used.has(cell))continue;
      const possible=[];
      for(const id of ids)for(const c of candidates[id]){
        if(expired()){exhausted=true;return null;}
        if(c.cells.includes(cell)&&c.cells.every(k=>!used.has(k)))possible.push(c);
      }
      if(!possible.length)return null;
      if(!choices||possible.length<choices.length)choices=possible;
      if(choices.length===1)break;
    }
    for(const c of choices??[]){
      const next=new Set(used);c.cells.forEach(k=>next.add(k));
      const found=visit(ids.filter(id=>id!==c.id),next,{...result,[c.id]:c.pose});
      if(found)return found;if(exhausted)return null;
    }
    return null;
  }
  const solution=visit(remaining,busy,cloneData(fixed));
  if(expired()||exhausted)return {status:'timeout',nodes};
  return {status:solution?'solved':'unsolvable',solution,nodes};
}
function findHint(level,placements,{budget=150000,now=Date.now,deadline=now()+HINT_SEARCH_MS}={}){
  const expired=()=>!!deadline&&now()>=deadline;
  const result=solve(level,placements,budget,{deadline,now});
  if(expired())return {status:'timeout'};
  if(result.status==='timeout'||result.status==='invalid')return {status:result.status};
  if(result.status==='solved'){
    const id=level.pieces.find(p=>!placements[p.id])?.id;
    return id?{status:'ready',type:'place',id,pose:result.solution[id]}:{status:'complete'};
  }
  const ids=Object.keys(placements);
  // Find the smallest subset whose removal permits completion. Show one removal at a time.
  for(let count=1;count<=ids.length;count++)for(let mask=1;mask<(1<<ids.length);mask++){
    if(expired())return {status:'timeout'};
    const remove=ids.filter((_,i)=>mask&(1<<i));if(remove.length!==count)continue;
    const kept=Object.fromEntries(Object.entries(placements).filter(([id])=>!remove.includes(id)));
    const candidate=solve(level,kept,budget,{deadline,now});
    if(expired())return {status:'timeout'};
    if(candidate.status==='timeout')return {status:'timeout'};
    if(candidate.status==='solved')return {status:'ready',type:'remove',id:remove[0]};
  }
  return {status:'unavailable'};
}

module.exports={key,orient,occupied,clonePlacements,busyCells,validPlacement,snapPlacement,validLayout,validSeatGoals,seatGoalsSatisfied,complete,newAttempt,cabinPose,cabinsFor,validCabinState,cabinTurnStatus,turnCabin,holdCabin,challengeStatus,snapshot,move,rotate,undo,HINT_SEARCH_MS,solve,findHint};
