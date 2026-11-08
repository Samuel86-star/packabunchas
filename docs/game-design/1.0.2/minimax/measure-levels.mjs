// Measures the shipped 60-level catalog: real solution multiplicity, solver
// cost, action-chain depth and ordering-branch counts. Read-only.
//
// Run: node docs/game-design/1.0.2/minimax/measure-levels.mjs
import {writeFileSync} from 'node:fs';
import {LEVELS as PACKING} from '../../../../demo/levels.js';
import {LINKED_CAMPAIGN_LEVELS} from '../../../../demo/linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from '../../../../demo/relay-campaign-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../../../../demo/transfer-campaign-data.js';
import {newAttempt,orient,key,occupied,cabinsFor,cabinTurnStatus,cabinPose,validCabinState,validPlacement,busyCells,solve,complete} from '../../../../demo/core.js';
import {planLinked,applyLinkedStep} from '../../../../demo/linked-hint.js';

const ALL=[...PACKING,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS];
const CAP=200000;

// Exact-cover count of labeled tilings for a set of cells.
// Every legal placement of every piece must be tried, not just the first hit.
function countTilings(level,cap=CAP,deadline=Date.now()+4000){
  const boardSet=new Set(level.board.map(key));
  const W=level.width,H=level.height;
  const opts=level.pieces.map(p=>{
    const orients=[];const seen=new Set();
    for(let r=0;r<4;r++){
      const cells=orient(p.cells,r),sig=cells.map(key).sort().join(';');
      if(seen.has(sig))continue;seen.add(sig);orients.push(cells);
    }
    const placements=[];
    for(const cells of orients)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const abs=cells.map(([cx,cy])=>[cx+x,cy+y]);
      if(abs.every(([ax,ay])=>boardSet.has(ax+','+ay)))placements.push(abs.map(([ax,ay])=>ax+','+ay));
    }
    return {id:p.id,placements,branch:placements.length};
  });
  const order=[...boardSet].sort((a,b)=>{
    const [ax,ay]=a.split(',').map(Number),[bx,by]=b.split(',').map(Number);
    return ay-by||ax-bx;
  });
  const used=new Set(),usedPiece=new Set();
  let count=0,truncated=false,expired=false;
  const rec=i=>{
    if(truncated||expired)return;
    if((i&7)===0&&Date.now()>deadline){expired=true;return;}
    if(i>=order.length){count++;if(count>=cap)truncated=true;return;}
    const cell=order[i];
    if(used.has(cell)){rec(i+1);return;}
    for(const opt of opts){
      if(usedPiece.has(opt.id))continue;
      for(const hit of opt.placements){
        if(!hit.includes(cell))continue;
        if(!hit.every(c=>!used.has(c)))continue;
        usedPiece.add(opt.id);for(const c of hit)used.add(c);
        rec(i+1);
        for(const c of hit)used.delete(c);usedPiece.delete(opt.id);
        if(truncated||expired)return;
      }
    }
  };
  rec(0);
  return {count,truncated,expired,branch:opts.reduce((n,o)=>n+o.branch,0)};
}

// Reference route for the cabin family, with a generous deadline.
function referenceRoute(level){
  for(const ms of [400,4000]){
    const a=newAttempt(level);
    const plan=planLinked(level,a,{limit:6000,deadline:Date.now()+ms});
    if(plan.status!=='timeout')return {plan,ms};
  }
  return {plan:{status:'unavailable',steps:[]},ms:0};
}

// Ordering-axis measurement: breadth-first search over mechanism states
// (heavy placements x cabin turns x held side). Counts how many distinct
// shortest action sequences reach a completable state.
function mechanismBFS(level,{cap=60000,deadline=Date.now()+6000}={}){
  const heavies=level.pieces.filter(p=>p.heavy);
  const locked=level.pieces.filter(p=>p.locked);
  const cabins=cabinsFor(level);
  const lockedPose=(turns,p)=>{
    const cb=cabins[p.cabinIndex??0];
    return cb&&level.initialPlacements[p.id]?cabinPose(p,level.initialPlacements[p.id],cb,turns[p.cabinIndex??0]):null;
  };
  const start={turns:cabins.map(()=>0),held:level.initialHeldCabin??null,heavy:{}};
  const sig=s=>JSON.stringify([s.turns,s.held,Object.entries(s.heavy).map(([id,p])=>id+':'+p.x+','+p.y+','+p.r).sort()]);
  const fixedOf=s=>{
    const fixed={};
    for(const p of locked){const pose=lockedPose(s.turns,p);if(pose)fixed[p.id]=pose;}
    for(const [id,pose] of Object.entries(s.heavy))fixed[id]=pose;
    return fixed;
  };
  const cache=new Map();
  const completable=s=>{
    if(heavies.some(p=>!s.heavy[p.id]))return false;
    const fixed=fixedOf(s);
    const ck=JSON.stringify(Object.entries(fixed).map(([id,p])=>id+':'+p.x+','+p.y+','+p.r).sort());
    if(!cache.has(ck))cache.set(ck,solve(level,fixed,150000,{deadline}).status==='solved');
    return cache.get(ck);
  };
  const queue=[{s:start,depth:0,paths:1}];
  const seen=new Map([[sig(start),{depth:0,paths:1}]]);
  let goalDepth=null,goalPaths=0,explored=0,expired=false;
  for(let i=0;i<queue.length;i++){
    const {s,depth,paths}=queue[i];
    explored++;
    if((explored&15)===0&&Date.now()>deadline){expired=true;break;}
    if(completable(s)){
      if(goalDepth===null){goalDepth=depth;goalPaths=paths;}
      else if(goalDepth===depth)goalPaths+=paths;
      continue;
    }
    if(goalDepth!==null&&depth>goalDepth)continue;
    const push=next=>{
      const k=sig(next);
      const prev=seen.get(k);
      if(!prev){seen.set(k,{depth:depth+1,paths});queue.push({s:next,depth:depth+1,paths});}
      else if(prev.depth===depth+1)prev.paths+=paths;
    };
    // turn a cabin
    for(let ci=0;ci<cabins.length;ci++){
      const cb=cabins[ci];
      if(level.gears&&s.held!==null&&s.held!==ci)continue;
      if(s.held===ci)continue;
      const turns=s.held===null?1:(s.held===ci?3:1);
      if(s.held===null&&!level.gears&&cabins.length>1){/* independent cabins still turn alone */}
      let blocked=false;const carried=[];
      for(const p of heavies){
        const pose=s.heavy[p.id];if(!pose)continue;
        const cells=occupied(p,pose);
        const inside=c=>c[0]>=cb.x&&c[0]<cb.x+cb.size&&c[1]>=cb.y&&c[1]<cb.y+cb.size;
        const n=cells.filter(inside).length;
        if(n===cells.length)carried.push(p.id);else if(n>0)blocked=true;
      }
      if(blocked)continue;
      const heavy={...s.heavy};
      for(const id of carried){heavy[id]=cabinPose(level.pieces.find(p=>p.id===id),heavy[id],cb,turns);}
      const next={turns:[...s.turns],held:s.held,heavy};
      next.turns[ci]=(next.turns[ci]+turns)%4;
      push(next);
    }
    // hold / release a side
    if(level.clutch){
      for(let ci=0;ci<cabins.length;ci++)push({turns:[...s.turns],held:s.held===ci?null:ci,heavy:{...s.heavy}});
    }
    // place or remove a heavy partner
    for(const p of heavies){
      const busy=busyCells(level,fixedOf(s),p.id);
      const current=s.heavy[p.id];
      for(let r=0;r<4;r++){
        if(p.heavy&&current&&current.r===r)continue;
        for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
          const pose={x,y,r};
          if(current&&current.x===x&&current.y===y&&current.r===r)continue;
          if(!validPlacement(level,fixedOf(s),p.id,pose,busy))continue;
          push({turns:[...s.turns],held:s.held,heavy:{...s.heavy,[p.id]:pose}});
        }
      }
      if(current){const next={...s.heavy};delete next[p.id];push({turns:[...s.turns],held:s.held,heavy:next});}
    }
  }
  return {depth:goalDepth,paths:goalPaths,states:explored,expired};
}

const rows=[];
for(const level of ALL){
  const cells=level.pieces.reduce((n,p)=>n+p.cells.length,0);
  const base={
    id:level.id,
    title:level.title,
    chapterId:level.chapterId,
    family:level.cabin?'cabin':'packing',
    version:level.version,
    w:level.width,
    h:level.height,
    boardCells:level.board.length,
    pieceCells:cells,
    pieces:level.pieces.length,
    challenge:level.challenge?level.challenge.kind+':'+level.challenge.limit:'',
    gears:!!level.gears,
    clutch:!!level.clutch,
    heavies:level.pieces.filter(p=>p.heavy).length,
    locked:level.pieces.filter(p=>p.locked).length,
    cabins:cabinsFor(level).length,
    hullGaps:level.width*level.height-level.board.length,
  };

  if(!level.cabin){
    const t=countTilings(level);
    const s=solve(level,{},150000,{deadline:0});
    // First-move survey: how many legal openings exist, and how many of them
    // are dead ends that force the player to undo.
    let openings=0,traps=0;
    for(const p of level.pieces){
      const seen=new Set();
      for(let r=0;r<4;r++)for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
        const pose={x,y,r};
        if(!validPlacement(level,{},p.id,pose))continue;
        const sig=pose.x+','+pose.y+','+pose.r;
        if(seen.has(sig))continue;seen.add(sig);
        openings++;
        if(solve(level,{[p.id]:pose},150000,{deadline:0}).status!=='solved')traps++;
      }
    }
    rows.push({...base,tilings:t.count,tilingsTruncated:t.truncated||t.expired,branch:t.branch,
      solverNodes:s.nodes,solverStatus:s.status,refSteps:null,mechSteps:null,mechPaths:null,
      openings,traps});
    continue;
  }

  const {plan,ms}=referenceRoute(level);
  const a=newAttempt(level);
  for(const step of plan.steps??[])applyLinkedStep(level,a,step);
  const reserved=new Set();
  for(const p of level.pieces){
    if(!p.heavy&&!p.locked)continue;
    const pose=a.placements[p.id];if(!pose)continue;
    for(const c of orient(p.cells,pose.r))reserved.add((pose.x+c[0])+','+(pose.y+c[1]));
  }
  const free=level.board.filter(([x,y])=>!reserved.has(x+','+y));
  const ordinary=level.pieces.filter(p=>!p.heavy&&!p.locked);
  const sub={width:level.width,height:level.height,board:free,pieces:ordinary};
  const t=ordinary.length?countTilings(sub):{count:1,truncated:false,expired:false,branch:0};
  const lastMech=(plan.steps??[]).reduce((acc,step,i)=>{
    const piece=level.pieces.find(p=>p.id===step.id);
    return (step.type==='turn'||step.type==='hold'||(piece&&piece.heavy))?i:acc;
  },-1);
  const bfs=mechanismBFS(level);
  rows.push({...base,tilings:t.count,tilingsTruncated:t.truncated||t.expired,branch:t.branch,
    solverNodes:null,solverStatus:null,refSteps:(plan.steps??[]).length,
    mechSteps:lastMech+1,mechDepth:bfs.depth,mechPaths:bfs.paths,mechStates:bfs.states,
    routeMs:ms,routeStatus:plan.status,
    initialBlocked:cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i).blocked.length).join('/')});
}

writeFileSync(new URL('./level-metrics.json',import.meta.url),JSON.stringify({
  scope:'Measured from the shipped 60-level catalog. tilings = labeled distinct layouts; refSteps = reference action chain; mechSteps = mechanism portion of that chain; mechDepth = BFS depth to a completable mechanism state; mechPaths = number of distinct shortest mechanism sequences.',
  generatedAt:new Date().toISOString(),
  rows,
},null,2)+'\n');

const pad=(v,n)=>String(v).padEnd(n);
console.log(pad('id',4)+pad('fam',8)+pad('pieces',7)+pad('cells',6)+pad('gaps',5)+pad('tilings',9)+pad('branch',8)+pad('nodes',8)+pad('mech',5)+pad('mPaths',8)+pad('refSteps',9)+'title');
for(const r of rows){
  console.log(pad(r.id,4)+pad(r.family,8)+pad(r.pieces,7)+pad(r.boardCells,6)+pad(r.hullGaps,5)+
    pad(r.tilings+(r.tilingsTruncated?'+':''),9)+pad(r.branch,8)+pad(r.solverNodes??'-',8)+
    pad(r.mechSteps??'-',5)+pad(r.mechPaths??'-',8)+pad(r.refSteps??'-',9)+r.title);
}
